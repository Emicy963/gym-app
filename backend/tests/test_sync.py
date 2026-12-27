import uuid
from datetime import UTC, datetime, timedelta
from threading import Barrier, Thread

import pytest
from django.db import connection
from django.utils import timezone

from accounts.models import User
from body.models import BodyMetric
from nutrition.models import NutritionTarget, Phase
from training.models import Exercise, Session, SetLog

from .test_isolation import make_exercise, make_metric, make_program, make_set, make_target

URL = "/api/v1/sync/"
T0 = datetime(2026, 12, 1, 18, 0, tzinfo=UTC)


def at(minutes):
    return (T0 + timedelta(minutes=minutes)).isoformat()


def session_item(**changes):
    return {
        "id": str(uuid.uuid4()),
        "client_updated_at": at(0),
        "deleted_at": None,
        "training_day": None,
        "name": "Pull",
        "date": "2026-12-01",
        "started_at": at(0),
        "ended_at": None,
        **changes,
    }


def set_item(session, exercise, /, **changes):
    return {
        "id": str(uuid.uuid4()),
        "client_updated_at": at(1),
        "deleted_at": None,
        "session": session["id"],
        "exercise": exercise.pk,
        "set_number": 1,
        "load_kg": "47.5",
        "reps": 10,
        "rir": 2,
        "set_type": "work",
        "performed_at": at(1),
        **changes,
    }


@pytest.fixture
def exercise(db):
    return make_exercise(None)


@pytest.fixture
def client(ana, client_for):
    return client_for(ana)


def metric_item(**changes):
    return {
        "id": str(uuid.uuid4()),
        "client_updated_at": at(0),
        "deleted_at": None,
        "date": "2026-12-01",
        "weight_kg": "82.4",
        **changes,
    }


def push(client, sessions=(), sets=(), **others):
    response = client.post(URL, {"sessions": sessions, "sets": sets, **others}, format="json")
    assert response.status_code == 200, response.content
    return response.json()


def pull(client, since=None):
    response = client.get(URL, {"since": since} if since else {})
    assert response.status_code == 200, response.content
    return response.json()


def statuses(results):
    return [r["status"] for r in results]


def test_resending_a_batch_does_not_duplicate(client, exercise):
    session = session_item()
    sets = [set_item(session, exercise, set_number=n) for n in (1, 2, 3)]
    first, second = push(client, [session], sets), push(client, [session], sets)
    assert first == second
    assert statuses(first["sets"]) == ["applied"] * 3
    assert (Session.objects.count(), SetLog.objects.count()) == (1, 3)


def test_pull_returns_what_was_pushed(client, exercise):
    session = session_item()
    item = set_item(session, exercise)
    push(client, [session], [item])
    data = pull(client)
    assert [s["id"] for s in data["sessions"]] == [session["id"]]
    received = data["sets"][0]
    assert received["load_kg"] == "47.50"
    assert datetime.fromisoformat(received["performed_at"]) == T0 + timedelta(minutes=1)
    # O que o servidor devolve pode ser reenviado tal como veio.
    assert statuses(push(client, data["sessions"], data["sets"])["sets"]) == ["applied"]


def test_latest_write_wins_whatever_the_arrival_order(client, exercise):
    session = session_item()
    old = set_item(session, exercise, reps=8, client_updated_at=at(1))
    new = {**old, "reps": 9, "client_updated_at": at(2)}
    push(client, [session], [new])
    result = push(client, sets=[old])["sets"][0]
    assert result["status"] == "stale"
    assert result["current"]["reps"] == 9
    assert SetLog.objects.get().reps == 9
    push(client, sets=[{**old, "reps": 11, "client_updated_at": at(3)}])
    assert SetLog.objects.get().reps == 11


def test_same_id_twice_in_one_batch(client, exercise):
    session = session_item()
    new = set_item(session, exercise, reps=9, client_updated_at=at(2))
    old = {**new, "reps": 8, "client_updated_at": at(1)}
    assert statuses(push(client, [session], [new, old])["sets"]) == ["applied", "stale"]
    assert SetLog.objects.get().reps == 9


def test_conflicts_are_resolved_per_set(client, exercise):
    session = session_item()
    a, b = set_item(session, exercise), set_item(session, exercise, set_number=2)
    push(client, [session], [a, b])
    phone = [{**a, "reps": 12, "client_updated_at": at(9)}, {**b, "client_updated_at": at(2)}]
    tablet = [
        {**a, "reps": 7, "client_updated_at": at(5)},
        {**b, "reps": 6, "client_updated_at": at(5)},
    ]
    push(client, sets=phone)
    assert statuses(push(client, sets=tablet)["sets"]) == ["stale", "applied"]
    assert SetLog.objects.get(pk=a["id"]).reps == 12
    assert SetLog.objects.get(pk=b["id"]).reps == 6


def test_deleted_set_stays_deleted_and_reaches_other_devices(client, exercise):
    session = session_item()
    item = set_item(session, exercise)
    push(client, [session], [item])
    cursor = pull(client)["cursor"]
    push(client, sets=[{**item, "deleted_at": at(3), "client_updated_at": at(3)}])
    assert statuses(push(client, sets=[{**item, "client_updated_at": at(2)}])["sets"]) == ["stale"]
    changed = pull(client, since=cursor)
    assert changed["sessions"] == []
    assert changed["sets"][0]["deleted_at"]


def test_pull_since_cursor_is_incremental(client, exercise):
    first = session_item()
    push(client, [first])
    cursor = pull(client)["cursor"]
    assert pull(client, since=cursor)["sessions"] == []
    second = session_item()
    push(client, [second])
    assert [s["id"] for s in pull(client, since=cursor)["sessions"]] == [second["id"]]


def test_one_invalid_item_does_not_block_the_rest(client, exercise):
    session = session_item()
    good = set_item(session, exercise)
    bad = [
        set_item(session, exercise, reps=-1),
        set_item(session, exercise, rir=11),
        set_item(session, exercise, load_kg="NaN"),
        set_item(session, exercise, exercise=10**30),
        set_item(session_item(), exercise),
        set_item(session, exercise, id="não-é-uuid"),
        "lixo",
        None,
    ]
    result = push(client, [session, {}], [*bad, good])
    assert statuses(result["sessions"]) == ["applied", "rejected"]
    assert statuses(result["sets"]) == ["rejected"] * len(bad) + ["applied"]
    assert all(r["errors"] for r in result["sets"][:-1])
    assert result["sets"][0]["id"] == bad[0]["id"]
    assert str(SetLog.objects.get().pk) == good["id"]


def test_malformed_or_oversized_batches_are_refused(client):
    assert client.post(URL, {"sets": "x"}, format="json").status_code == 400
    assert client.post(URL, {"sets": [{}] * 501}, format="json").status_code == 400
    assert client.get(URL, {"since": "ontem"}).status_code == 400


def test_clock_ahead_cannot_win_forever(client, exercise):
    session = session_item()
    item = set_item(session, exercise, client_updated_at="2999-01-01T00:00:00Z")
    push(client, [session], [item])
    assert SetLog.objects.get().client_updated_at <= timezone.now()
    later = {**item, "reps": 5, "client_updated_at": timezone.now().isoformat()}
    assert statuses(push(client, sets=[later])["sets"]) == ["applied"]


def test_cannot_touch_or_see_another_users_data(client, ana, rui, client_for, exercise):
    theirs = make_set(rui, exercise)
    before = SetLog.objects.filter(pk=theirs.pk).values().get()
    mine = session_item()
    newest = {"client_updated_at": timezone.now().isoformat()}
    result = push(
        client,
        [mine, session_item(id=str(theirs.session_id), **newest)],
        [
            set_item(mine, exercise, id=str(theirs.pk), **newest),  # roubar a série
            set_item({"id": str(theirs.session_id)}, exercise),  # escrever na sessão alheia
            set_item(mine, make_exercise(rui, "Privado")),  # usar exercício alheio
        ],
    )
    assert statuses(result["sessions"]) == ["applied", "rejected"]
    assert statuses(result["sets"]) == ["rejected"] * 3
    assert "current" not in str(result)
    assert SetLog.objects.filter(pk=theirs.pk).values().get() == before
    assert Session.objects.get(pk=theirs.session_id).user == rui
    assert [s["id"] for s in pull(client)["sessions"]] == [mine["id"]]
    assert pull(client)["sets"] == []
    assert len(pull(client_for(rui))["sets"]) == 1


def test_refuses_local_data_from_another_account(client, ana, rui):
    batch = {"sessions": [session_item()]}
    wrong = client.post(URL, batch, format="json", HTTP_X_USER_ID=str(rui.pk))
    assert wrong.status_code == 401
    assert not Session.objects.exists()
    right = client.post(URL, batch, format="json", HTTP_X_USER_ID=str(ana.pk))
    assert right.status_code == 200


def test_missing_or_foreign_training_day_keeps_the_workout(client, ana, rui):
    mine, foreign = make_program(ana).days.get(), make_program(rui).days.get()
    sessions = [session_item(training_day=pk) for pk in (mine.pk, foreign.pk, 999999)]
    assert statuses(push(client, sessions)["sessions"]) == ["applied"] * 3
    days = {str(s.pk): s.training_day_id for s in Session.objects.all()}
    assert [days[s["id"]] for s in sessions] == [mine.pk, None, None]


def test_deleting_a_program_keeps_the_history(client, ana):
    program = make_program(ana)
    session = session_item(training_day=program.days.get().pk)
    push(client, [session])
    assert client.delete(f"/api/v1/programs/{program.pk}/").status_code == 204
    saved = Session.objects.get()
    assert (saved.training_day, saved.name) == (None, "Pull")


def test_archived_exercise_still_accepts_sets(client, ana):
    exercise = make_exercise(ana)
    client.delete(f"/api/v1/exercises/{exercise.pk}/")
    session = session_item()
    assert statuses(push(client, [session], [set_item(session, exercise)])["sets"]) == ["applied"]


@pytest.mark.django_db(transaction=True)
def test_simultaneous_identical_requests_do_not_duplicate_or_fail(client_for):
    user = User.objects.create_user("corrida@example.com", "x")
    exercise = Exercise.objects.create(name="R", primary_muscle="back", equipment="cable")
    session = session_item()
    batch = {"sessions": [session], "sets": [set_item(session, exercise)]}
    clients = [client_for(user) for _ in range(4)]
    barrier, codes = Barrier(4), []

    def send(client):
        try:
            barrier.wait()
            codes.append(client.post(URL, batch, format="json").status_code)
        finally:
            connection.close()

    threads = [Thread(target=send, args=[c]) for c in clients]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert codes == [200] * 4
    assert (Session.objects.count(), SetLog.objects.count()) == (1, 1)


def test_set_type_is_required_and_stored(client, exercise):
    session = session_item()
    feeder = set_item(session, exercise, set_type="feeder")
    unknown = set_item(session, exercise, set_type="outra")
    old_client = set_item(session, exercise, is_warmup=True)
    del old_client["set_type"]
    result = push(client, [session], [feeder, unknown, old_client])
    assert statuses(result["sets"]) == ["applied", "rejected", "rejected"]
    assert [item["set_type"] for item in pull(client)["sets"]] == ["feeder"]


def test_body_metrics_sync_like_the_rest(client):
    item = metric_item(waist_cm=81.5)
    assert push(client, metrics=[item]) == push(client, metrics=[item])
    received = pull(client)
    assert [m["weight_kg"] for m in received["metrics"]] == ["82.40"]
    assert received["metrics"][0]["arm_right_cm"] is None
    newer = {**item, "weight_kg": 82, "client_updated_at": at(5)}
    assert statuses(push(client, metrics=[newer, item])["metrics"]) == ["applied", "stale"]
    assert BodyMetric.objects.get().weight_kg == 82
    push(client, metrics=[{**newer, "deleted_at": at(6), "client_updated_at": at(6)}])
    assert pull(client, received["cursor"])["metrics"][0]["deleted_at"]


def test_impossible_metrics_are_rejected(client):
    bad = [metric_item(weight_kg=8), metric_item(calf_left_cm=900), metric_item(date="ontem")]
    results = push(client, metrics=[*bad, metric_item()])["metrics"]
    assert statuses(results) == ["rejected"] * 3 + ["applied"]


def test_cannot_touch_or_see_another_users_metrics(client, ana, rui):
    theirs = make_metric(rui)
    stolen = metric_item(id=str(theirs.pk), client_updated_at=timezone.now().isoformat())
    result = push(client, metrics=[stolen])["metrics"]
    assert statuses(result) == ["rejected"]
    assert "current" not in str(result)
    assert pull(client)["metrics"] == []
    theirs.refresh_from_db()
    assert (theirs.user, theirs.weight_kg) == (rui, 82)


def phase_item(**changes):
    return {
        "id": str(uuid.uuid4()),
        "client_updated_at": at(0),
        "deleted_at": None,
        "kind": "cut",
        "start_date": "2026-12-01",
        "end_date": None,
        "rate_min": -1,
        "rate_max": -0.5,
        "resting_kcal": 1850,
        **changes,
    }


def target_item(phase_id, **changes):
    return {
        "id": str(uuid.uuid4()),
        "client_updated_at": at(0),
        "deleted_at": None,
        "phase": phase_id,
        "date": "2026-12-01",
        "kcal": 2300,
        "protein_g": 185,
        "fat_g": 65,
        "carbs_g": 245,
        "reason": "start",
        "accepted": True,
        "weekly_change_kg": None,
        **changes,
    }


def test_phases_and_targets_sync_together_and_repeat_safely(client):
    phase = phase_item()
    target = target_item(phase["id"])
    first = push(client, phases=[phase], targets=[target])
    assert statuses(first["phases"] + first["targets"]) == ["applied"] * 2
    assert push(client, phases=[phase], targets=[target]) == first
    assert (Phase.objects.count(), NutritionTarget.objects.count()) == (1, 1)
    received = pull(client)
    assert received["phases"][0]["rate_min"] == "-1.00"
    assert (received["targets"][0]["phase"], received["targets"][0]["kcal"]) == (phase["id"], 2300)
    assert pull(client, received["cursor"])["targets"] == []


def test_impossible_phases_and_targets_are_rejected(client):
    phase = phase_item()
    bad_phases = [
        phase_item(end_date="2026-11-30"),
        phase_item(rate_min=1),
        phase_item(kind="outra"),
    ]
    bad_targets = [
        target_item(phase["id"], kcal=100),
        target_item(phase["id"], reason="outro"),
        target_item(str(uuid.uuid4())),
    ]
    result = push(client, phases=[*bad_phases, phase], targets=bad_targets)
    assert statuses(result["phases"]) == ["rejected"] * 3 + ["applied"]
    assert statuses(result["targets"]) == ["rejected"] * 3


def test_cannot_touch_or_see_another_users_phases_and_targets(client, rui):
    theirs = make_target(rui)
    now = timezone.now().isoformat()
    result = push(
        client,
        phases=[phase_item(id=str(theirs.phase_id), client_updated_at=now)],
        targets=[
            target_item(str(theirs.phase_id)),
            target_item(str(theirs.phase_id), id=str(theirs.pk), client_updated_at=now),
        ],
    )
    assert statuses(result["phases"] + result["targets"]) == ["rejected"] * 3
    assert "current" not in str(result)
    received = pull(client)
    assert received["phases"] == received["targets"] == []
    theirs.refresh_from_db()
    assert (theirs.kcal, theirs.phase.kind, theirs.phase.user) == (3150, "bulk", rui)

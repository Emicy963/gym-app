"""Passa para o R2 as fotos que ainda estão na base de dados. Pode repetir-se."""

from django.core.files.storage import storages
from django.core.management.base import BaseCommand, CommandError

from body.models import ProgressPhoto, discard_photo, store_photo


class Command(BaseCommand):
    help = __doc__

    def handle(self, **options):
        left = ProgressPhoto.objects.filter(file="")
        moved = 0
        for pk in list(left.values_list("pk", flat=True)):
            # Uma de cada vez, e já pode ter sido apagada ou substituída entretanto.
            photo = left.filter(pk=pk).first()
            if photo is None:
                continue
            image = bytes(photo.image)
            name = store_photo(image)
            with storages["photos"].open(name) as file:
                same = file.read() == image
            # A original fica na base de dados até o fundador mandar apagar a coluna.
            if same and left.filter(pk=pk).update(file=name):
                moved += 1
            else:
                discard_photo(name)
                if not same:
                    raise CommandError(f"A foto {pk} não ficou igual. Parei aí.")
        self.stdout.write(f"Fotos passadas: {moved}. Por passar: {left.count()}.")

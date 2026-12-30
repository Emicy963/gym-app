from django.urls import path

from body.views import PhotoExportView

from . import views

urlpatterns = [
    path("auth/csrf/", views.CsrfView.as_view(), name="csrf"),
    path("auth/register/", views.RegisterView.as_view(), name="register"),
    path("auth/login/", views.LoginView.as_view(), name="login"),
    path("auth/logout/", views.LogoutView.as_view(), name="logout"),
    path("auth/reset/", views.ResetView.as_view(), name="reset"),
    path("auth/reset/confirm/", views.ResetConfirmView.as_view(), name="reset-confirm"),
    path("waiting-list/", views.WaitingListView.as_view(), name="waiting-list"),
    path("waiting-list/leave/", views.LeaveWaitingView.as_view(), name="waiting-list-leave"),
    path("me/", views.MeView.as_view(), name="me"),
    path("me/password/", views.PasswordView.as_view(), name="password"),
    path("me/export/", views.ExportView.as_view(), name="export"),
    path("me/export/photos/", PhotoExportView.as_view(), name="export-photos"),
]

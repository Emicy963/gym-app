from django.contrib import admin
from django.urls import include, path, re_path

from accounts.views import admin_login
from config.views import frontend

urlpatterns = [
    path("admin/login/", admin_login),
    path("admin/", admin.site.urls),
    path("api/v1/", include("config.api")),
    # As rotas do React abrem todas a mesma página. Com ponto é um ficheiro: se falta, é 404.
    re_path(r"^(?!api/|admin|static/)[^.]*$", frontend),
]

"""Único ponto de filtragem por dono. O AccessGrant da v2 entra em `visible_to`."""

from django.db import models
from rest_framework import serializers
from rest_framework.permissions import SAFE_METHODS
from rest_framework.viewsets import ModelViewSet


class OwnedQuerySet(models.QuerySet):
    """O modelo indica em `OWNER_PATH` o caminho até ao utilizador dono."""

    def owned_by(self, user):
        return self.filter(**{self.model.OWNER_PATH: user})

    def visible_to(self, user):
        return self.owned_by(user)


class CatalogQuerySet(OwnedQuerySet):
    """Linhas sem dono são públicas: toda a gente lê, ninguém as altera pela API."""

    def visible_to(self, user):
        return self.owned_by(user) | self.filter(**{f"{self.model.OWNER_PATH}__isnull": True})


class OwnedViewSet(ModelViewSet):
    def get_queryset(self):
        queryset = super().get_queryset()
        if self.request.method in SAFE_METHODS:
            return queryset.visible_to(self.request.user)
        return queryset.owned_by(self.request.user)

    def perform_create(self, serializer):
        serializer.save(**{serializer.Meta.model.OWNER_PATH: self.request.user})


class VisiblePrimaryKeyRelatedField(serializers.PrimaryKeyRelatedField):
    """Só aceita referências a objetos que o utilizador pode ver."""

    def get_queryset(self):
        return super().get_queryset().visible_to(self.context["request"].user)

from django.contrib import admin

from .models import Exercise


@admin.register(Exercise)
class ExerciseAdmin(admin.ModelAdmin):
    list_display = ["name", "primary_muscle", "equipment", "owner", "is_archived"]
    list_filter = ["primary_muscle", "equipment", "is_archived"]
    search_fields = ["name"]
    autocomplete_fields = ["owner"]

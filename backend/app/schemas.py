from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from .models import Category, Priority, Role, Status


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(ORM):
    id: int
    name: str
    email: str
    role: Role


class UserCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: Role = Role.reporter


class LocationOut(ORM):
    id: int
    building: str
    name: str
    floor: int


class LocationCreate(BaseModel):
    building: str = Field(min_length=1, max_length=80)
    name: str = Field(min_length=1, max_length=80)
    floor: int = Field(default=1, ge=-5, le=50)


class ClassifyIn(BaseModel):
    title: str = Field(default="", max_length=140)
    description: str = Field(default="", max_length=4000)


class Suggestion(BaseModel):
    category: Category
    priority: Priority
    confidence: float = Field(ge=0, le=1)
    source: str  # "ia" o "reglas"
    reason: str


class EventOut(ORM):
    id: int
    kind: str
    message: str
    created_at: datetime
    user: UserOut


class IncidentOut(ORM):
    id: int
    title: str
    description: str
    category: Category
    priority: Priority
    status: Status
    ai_category: Category | None
    ai_priority: Priority | None
    ai_confidence: float | None
    ai_source: str | None
    photo_url: str | None = None
    location: LocationOut
    reporter: UserOut
    assignee: UserOut | None
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None


class IncidentDetail(IncidentOut):
    events: list[EventOut]


class IncidentPage(BaseModel):
    items: list[IncidentOut]
    total: int


class IncidentUpdate(BaseModel):
    status: Status | None = None
    priority: Priority | None = None
    category: Category | None = None
    assignee_id: int | None = Field(default=None, description="Usa 0 para quitar la asignación")


class CommentIn(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


class CountItem(BaseModel):
    key: str
    count: int


class WeekItem(BaseModel):
    week_start: str
    created: int
    resolved: int


class BuildingItem(BaseModel):
    building: str
    open: int
    critical: int


class Metrics(BaseModel):
    total: int
    open: int
    critical_open: int
    resolved_last_30d: int
    avg_resolution_hours: float | None
    by_status: list[CountItem]
    by_category: list[CountItem]
    by_priority: list[CountItem]
    top_locations: list[CountItem]
    buildings: list[BuildingItem]
    weekly: list[WeekItem]

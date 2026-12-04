from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Location, Role, User
from ..schemas import LocationCreate, LocationOut
from ..security import get_current_user, require_roles

router = APIRouter(prefix="/api/locations", tags=["ubicaciones"])


@router.get("", response_model=list[LocationOut])
def list_locations(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.scalars(select(Location).order_by(Location.building, Location.floor, Location.name)).all()


@router.post("", response_model=LocationOut, status_code=status.HTTP_201_CREATED)
def create_location(
    data: LocationCreate, db: Session = Depends(get_db), _: User = Depends(require_roles(Role.admin))
):
    location = Location(**data.model_dump())
    db.add(location)
    db.commit()
    return location

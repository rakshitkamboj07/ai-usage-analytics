
from datetime import date

from sqlalchemy import (
    CheckConstraint,
    Date,
    ForeignKey,
    Integer,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class DepartmentLicenseAggregate(Base):
    __tablename__ = "department_license_aggregate"

    __table_args__ = (
        UniqueConstraint(
            "department_id",
            "tool_id",
            "snapshot_date",
            name="uq_department_license_aggregate",
        ),
        CheckConstraint(
            "assigned_seats >= 0",
            name="ck_department_license_assigned_seats",
        ),
        CheckConstraint(
            "directory_users >= 0",
            name="ck_department_license_directory_users",
        ),
        CheckConstraint(
            "assigned_seats <= directory_users",
            name="ck_department_license_assignment_limit",
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
    )

    department_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("departments.id"),
        nullable=False,
        index=True,
    )

    tool_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("tools.id"),
        nullable=False,
        index=True,
    )

    snapshot_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
        index=True,
    )

    assigned_seats: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    directory_users: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

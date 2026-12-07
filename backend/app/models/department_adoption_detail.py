
from datetime import date

from sqlalchemy import (
    CheckConstraint,
    Date,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class DepartmentAdoptionDetail(Base):

    __tablename__ = "department_adoption_detail"

    __table_args__ = (
        UniqueConstraint(
            "department_id",
            "period_code",
            "report_refresh_date",
            name="uq_department_adoption_detail",
        ),
        CheckConstraint(
            "period_code = 'D90'",
            name="ck_department_adoption_period",
        ),
        CheckConstraint(
            "reported_users >= 10",
            name="ck_department_adoption_population",
        ),
        CheckConstraint(
            "active_users >= 0",
            name="ck_department_adoption_active_users",
        ),
        CheckConstraint(
            "active_users <= reported_users",
            name="ck_department_adoption_active_limit",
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

    period_code: Mapped[str] = mapped_column(
        String(3),
        nullable=False,
    )

    report_refresh_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
        index=True,
    )

    reported_users: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    active_users: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )


from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class LicensePricing(Base):
    __tablename__ = "license_pricing"

    __table_args__ = (
        CheckConstraint(
            "unit_price >= 0",
            name="ck_license_pricing_unit_price_nonnegative",
        ),
        CheckConstraint(
            "billable_seats >= 0",
            name="ck_license_pricing_billable_seats_nonnegative",
        ),
        CheckConstraint(
            "billing_period IN ('monthly', 'annual')",
            name="ck_license_pricing_billing_period",
        ),
        CheckConstraint(
            "length(currency) = 3 AND currency = upper(currency)",
            name="ck_license_pricing_currency",
        ),
        CheckConstraint(
            "effective_to IS NULL OR effective_to >= effective_from",
            name="ck_license_pricing_effective_dates",
        ),
        CheckConstraint(
            "renewal_date IS NULL OR renewal_date >= effective_from",
            name="ck_license_pricing_renewal_date",
        ),
        CheckConstraint(
            "length(trim(pricing_source)) > 0",
            name="ck_license_pricing_source_not_empty",
        ),
        UniqueConstraint(
            "tool_id",
            "effective_from",
            name="uq_license_pricing_tool_effective_from",
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    tool_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("tools.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    unit_price: Mapped[Decimal] = mapped_column(
        Numeric(18, 6),
        nullable=False,
    )

    currency: Mapped[str] = mapped_column(
        String(3),
        nullable=False,
    )

    billing_period: Mapped[str] = mapped_column(
        String(10),
        nullable=False,
    )

    billable_seats: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    effective_from: Mapped[date] = mapped_column(
        Date,
        nullable=False,
        index=True,
    )

    effective_to: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    renewal_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    verified_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    pricing_source: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

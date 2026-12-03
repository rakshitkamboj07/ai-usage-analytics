
from datetime import date


def calculate_observed_application_users(
    activity_dates: list[date | None],
    *,
    window_start: date,
    window_end: date,
    minimum_group_size: int,
    overall_active_users: int | None,
) -> int | None:
    """Calculate privacy-safe observed application activity."""

    if type(minimum_group_size) is not int:
        raise ValueError("Invalid privacy threshold.")

    if minimum_group_size < 10:
        raise ValueError("Privacy threshold must be at least 10.")

    if type(window_start) is not date or type(window_end) is not date:
        raise ValueError("Invalid reporting window.")

    if window_start > window_end:
        raise ValueError("Invalid reporting window.")

    population = len(activity_dates)

    for activity_date in activity_dates:
        if activity_date is None:
            continue

        if type(activity_date) is not date:
            raise ValueError("Invalid application activity date.")

        if activity_date > window_end:
            raise ValueError("Activity date exceeds reporting window.")

    if population < minimum_group_size:
        return None

    if overall_active_users is None:
        return None

    if (
        type(overall_active_users) is not int
        or not 0 <= overall_active_users <= population
    ):
        raise ValueError("Invalid overall active-user count.")

    if overall_active_users < minimum_group_size:
        return None

    observed_users = sum(
        activity_date is not None
        and window_start <= activity_date <= window_end
        for activity_date in activity_dates
    )

    if observed_users > overall_active_users:
        return None

    if observed_users < minimum_group_size:
        return None

    population_residual = population - observed_users

    if 0 < population_residual < minimum_group_size:
        return None

    active_residual = overall_active_users - observed_users

    if 0 < active_residual < minimum_group_size:
        return None

    return observed_users


from app.integrations.microsoft_graph_client import (
    MicrosoftGraphClient,
)


class CopilotTrendClient(MicrosoftGraphClient):
    """
    Microsoft Graph organization-level historical
    Copilot reporting client.

    Reuses the existing Graph client's authentication,
    secure HTTP transport, retry handling and CSV parsing.
    """

    def get_copilot_usage_trend(
        self,
        period: str = "D90",
    ) -> list[dict[str, str]]:

        if period != "D90":
            raise ValueError(
                "Unsupported Copilot trend report period."
            )

        endpoint = (
            "/copilot/reports/"
            "getMicrosoft365CopilotUserCountTrend"
            "(period='D90',version='v2')"
        )

        return self._get_report_csv(endpoint)

from datetime import datetime

from .models import LifeEvent


class EventStore:
    def __init__(self, table):
        self.table = table

    def put_if_new(self, event: LifeEvent) -> bool:
        from botocore.exceptions import ClientError

        item = event.to_dict() | {"PK": f"OWNER#{event.ownerId}", "SK": f"EVENT#{event.timestamp}#{event.id}"}
        try:
            self.table.put_item(Item=item, ConditionExpression="attribute_not_exists(PK) AND attribute_not_exists(SK)")
            return True
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                return False
            raise

    def list_between(self, owner_id: str, start: datetime, end: datetime, limit: int = 100) -> list[dict]:
        from boto3.dynamodb.conditions import Key

        response = self.table.query(
            KeyConditionExpression=Key("PK").eq(f"OWNER#{owner_id}") & Key("SK").between(
                f"EVENT#{start.isoformat().replace('+00:00', 'Z')}",
                f"EVENT#{end.isoformat().replace('+00:00', 'Z')}"),
            Limit=limit + 1,
        )
        events = []
        for item in response.get("Items", []):
            if item["timestamp"] >= end.isoformat().replace("+00:00", "Z"):
                continue
            events.append({key: value for key, value in item.items() if key not in {"PK", "SK"}})
        return events[:limit]

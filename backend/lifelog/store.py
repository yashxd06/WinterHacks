from datetime import datetime

from .models import LifeEvent
from .manual import ManualNotFound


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

    def update_manual_event(self, owner_id: str, event_id: str, timestamp: str, changes: dict) -> dict:
        from botocore.exceptions import ClientError

        names = {"#id": "id", "#source": "source"}
        values = {":id": event_id, ":manual": "manual"}
        sets, removes = [], []
        for field, value in changes.items():
            names[f"#{field}"] = field
            if value is None:
                removes.append(f"#{field}")
            else:
                values[f":{field}"] = value
                sets.append(f"#{field} = :{field}")
        expression = " ".join(part for part in (
            "SET " + ", ".join(sets) if sets else "",
            "REMOVE " + ", ".join(removes) if removes else "",
        ) if part)
        try:
            result = self.table.update_item(
                Key={"PK": f"OWNER#{owner_id}", "SK": f"EVENT#{timestamp}#{event_id}"},
                UpdateExpression=expression,
                ConditionExpression="attribute_exists(PK) AND #id = :id AND #source = :manual",
                ExpressionAttributeNames=names, ExpressionAttributeValues=values,
                ReturnValues="ALL_NEW",
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                raise ManualNotFound from None
            raise
        return {key: value for key, value in result["Attributes"].items() if key not in {"PK", "SK"}}

    def delete_manual_event(self, owner_id: str, event_id: str, timestamp: str) -> None:
        from botocore.exceptions import ClientError

        try:
            self.table.delete_item(
                Key={"PK": f"OWNER#{owner_id}", "SK": f"EVENT#{timestamp}#{event_id}"},
                ConditionExpression="attribute_exists(PK) AND #id = :id AND #source = :manual",
                ExpressionAttributeNames={"#id": "id", "#source": "source"},
                ExpressionAttributeValues={":id": event_id, ":manual": "manual"},
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                raise ManualNotFound from None
            raise

    def try_start_sync(self, owner_id: str, source: str, now_epoch: int, cooldown_seconds: int = 60) -> tuple[bool, int]:
        from botocore.exceptions import ClientError

        key = {"PK": f"OWNER#{owner_id}", "SK": f"INTEGRATION#{source}"}
        try:
            self.table.update_item(
                Key=key,
                UpdateExpression="SET nextAllowed = :next",
                ConditionExpression="attribute_not_exists(nextAllowed) OR nextAllowed <= :now",
                ExpressionAttributeValues={":now": now_epoch, ":next": now_epoch + cooldown_seconds},
            )
            return True, 0
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                item = self.table.get_item(Key=key, ConsistentRead=True, ProjectionExpression="nextAllowed").get("Item", {})
                return False, max(1, int(item.get("nextAllowed", now_epoch + 1)) - now_epoch)
            raise

    def get_integration(self, owner_id: str, source: str) -> dict:
        return self.table.get_item(Key={"PK": f"OWNER#{owner_id}", "SK": f"INTEGRATION#{source}"}, ConsistentRead=True).get("Item", {})

    def update_integration(self, owner_id: str, source: str, values: dict[str, bool]) -> dict:
        names = {f"#{key}": key for key in values}
        attributes = {f":{key}": value for key, value in values.items()}
        expression = "SET " + ", ".join(f"#{key} = :{key}" for key in values)
        result = self.table.update_item(
            Key={"PK": f"OWNER#{owner_id}", "SK": f"INTEGRATION#{source}"},
            UpdateExpression=expression, ExpressionAttributeNames=names,
            ExpressionAttributeValues=attributes, ReturnValues="ALL_NEW",
        )
        return result["Attributes"]

    def record_sync(self, owner_id: str, source: str, at: str, error: str | None = None) -> None:
        update = "SET lastAttemptAt = :at, lastError = :error"
        if error is None:
            update += ", lastSuccessAt = :at"
        self.table.update_item(
            Key={"PK": f"OWNER#{owner_id}", "SK": f"INTEGRATION#{source}"},
            UpdateExpression=update,
            ExpressionAttributeValues={":at": at, ":error": error},
        )

    def save_leetcode_snapshot(self, owner_id: str, total_solved: int, daily_submissions: dict[str, int], synced_at: str,
                               calendar_years: list[int]) -> None:
        self.table.put_item(Item={"PK": f"OWNER#{owner_id}", "SK": "SNAPSHOT#leetcode",
                                  "totalSolved": total_solved, "dailySubmissions": daily_submissions,
                                  "syncedAt": synced_at, "calendarYears": calendar_years})

    def get_leetcode_snapshot(self, owner_id: str) -> dict | None:
        return self.table.get_item(Key={"PK": f"OWNER#{owner_id}", "SK": "SNAPSHOT#leetcode"}).get("Item")

    def save_health_day(self, owner_id: str, aggregate: dict, synced_at: str) -> None:
        self.table.put_item(Item={"PK": f"OWNER#{owner_id}", "SK": f"HEALTH#{aggregate['date']}",
                                  **aggregate, "syncedAt": synced_at})

    def get_health_day(self, owner_id: str, day: str) -> dict | None:
        return self.table.get_item(Key={"PK": f"OWNER#{owner_id}", "SK": f"HEALTH#{day}"}, ConsistentRead=True).get("Item")

    def list_health_days(self, owner_id: str, first_day: str, last_day: str) -> list[dict]:
        from boto3.dynamodb.conditions import Key

        result = self.table.query(
            KeyConditionExpression=Key("PK").eq(f"OWNER#{owner_id}") & Key("SK").between(
                f"HEALTH#{first_day}", f"HEALTH#{last_day}"),
            ConsistentRead=True, Limit=7,
        )
        return result.get("Items", [])

    def delete_health_data(self, owner_id: str) -> None:
        from boto3.dynamodb.conditions import Key

        query = {"KeyConditionExpression": Key("PK").eq(f"OWNER#{owner_id}") & Key("SK").begins_with("HEALTH#"),
                 "ProjectionExpression": "PK, SK"}
        while True:
            result = self.table.query(**query)
            for item in result.get("Items", []):
                self.table.delete_item(Key=item)
            if "LastEvaluatedKey" not in result:
                break
            query["ExclusiveStartKey"] = result["LastEvaluatedKey"]
        self.table.delete_item(Key={"PK": f"OWNER#{owner_id}", "SK": "INTEGRATION#health_connect"})

    def list_between(self, owner_id: str, start: datetime, end: datetime, limit: int = 100,
                     visible_sources: set[str] | None = None) -> list[dict]:
        from boto3.dynamodb.conditions import Key

        events = []
        query = {
            "KeyConditionExpression": Key("PK").eq(f"OWNER#{owner_id}") & Key("SK").between(
                f"EVENT#{start.isoformat().replace('+00:00', 'Z')}",
                f"EVENT#{end.isoformat().replace('+00:00', 'Z')}"),
            "Limit": min(limit, 100),
        }
        while len(events) < limit:
            response = self.table.query(**query)
            for item in response.get("Items", []):
                if item["timestamp"] < end.isoformat().replace("+00:00", "Z") and (
                    visible_sources is None or item["source"] in visible_sources
                ):
                    events.append({key: value for key, value in item.items() if key not in {"PK", "SK"}})
            if not response.get("LastEvaluatedKey"):
                break
            query["ExclusiveStartKey"] = response["LastEvaluatedKey"]
            query["Limit"] = min(limit - len(events), 100)
        return events[:limit]

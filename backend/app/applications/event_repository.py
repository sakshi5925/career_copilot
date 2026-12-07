from app.applications.event_model import ApplicationEvent

class ApplicationEventRepository:

    def __init__(self, db: Session):
        self.db = db

    def create(self, event: ApplicationEvent):
        self.db.add(event)
        self.db.commit()
        self.db.refresh(event)
        return event

    def get_by_application_id(self, application_id: int):
        return (
            self.db.query(ApplicationEvent)
            .filter(
                ApplicationEvent.application_id == application_id
            )
            .order_by(
                ApplicationEvent.created_at.asc(),
                ApplicationEvent.id.asc()
            )
            .all()
        )

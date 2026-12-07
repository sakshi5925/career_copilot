from app.db.database import engine

try:
    with engine.connect() as connection:
        print("Database connection successful! ✅")

except Exception as error:
    print(
        "Database connection failed "
        f"(error_type={type(error).__name__})."
    )
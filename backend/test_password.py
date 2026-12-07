from app.auth.security import hash_password, verify_password


password = "hello123"

hashed = hash_password(password)

print(
    "Password verification checks completed. "
    "Correct password verified:",
    verify_password(password, hashed)
)
print(
    "Incorrect password rejected:",
    not verify_password("wrong123", hashed)
)
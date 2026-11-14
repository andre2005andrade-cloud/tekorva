# Auth testing
- mongosh: db.users.find({role:"admin"}) -> password_hash starts with $2b$
- curl -c c.txt -X POST $API/api/auth/login -H "Content-Type: application/json" -d '{"email":"...","password":"..."}'
- curl -b c.txt $API/api/auth/me ; curl -b c.txt $API/api/admin/quotes
- 5 failed logins => 429 lockout 15 min

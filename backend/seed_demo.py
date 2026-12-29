"""
Seed demo user data into Supabase for VoiceWallet demo.
Realistic Tamil-speaking user: Meena, a small shop owner from Chennai.
Run once: python3 seed_demo.py
"""
import psycopg2, psycopg2.extras, uuid
from datetime import datetime, timedelta

import os
DB_URL = os.getenv("DATABASE_URL", "")
if not DB_URL:
    raise RuntimeError("Set DATABASE_URL in environment before running seed_demo.py")
USER = "demo"
LANG = "ta-IN"

conn = psycopg2.connect(DB_URL)
cur = conn.cursor()

# Clear existing demo data
for table in ["transactions","parties","tracks","call_log","followups","voice_clone","reminder_settings"]:
    cur.execute(f"DELETE FROM {table} WHERE user_name=%s", (USER,))
cur.execute("DELETE FROM users WHERE name=%s", (USER,))
cur.execute("INSERT INTO users (name, language) VALUES (%s, %s) ON CONFLICT (name) DO UPDATE SET language=%s",
            (USER, LANG, LANG))

now = datetime.now()
def dt(days_ago=0, hour=10):
    return (now - timedelta(days=days_ago)).replace(hour=hour, minute=0, second=0).isoformat()

# ── Transactions — realistic Tamil speech as original_text ──────────────────
# (id, user_name, type, item, amount, category, payment_method, party, status, disputed, timestamp, original_text)
transactions = [
    # Income — received
    (str(uuid.uuid4()), USER, "income", "Salary", 45000, "Salary", "Bank", "", "paid", False,
     dt(2), "innaiku salary account la vanduchu 45000 rupay"),

    (str(uuid.uuid4()), USER, "income", "Freelance project", 12000, "Freelance", "UPI", "Priya", "unpaid", False,
     dt(5), "priya project mudinchi 12000 tharananum"),

    (str(uuid.uuid4()), USER, "income", "Sari sale", 8400, "Sales", "Cash", "Meena", "unpaid", False,
     dt(10), "meena kitta 8400 worth sari vitten credit la"),

    (str(uuid.uuid4()), USER, "income", "Tuition fee", 3000, "Freelance", "Cash", "Rajan", "unpaid", False,
     dt(15), "rajan payyan fee 3000 indha maasam kudukanum"),

    (str(uuid.uuid4()), USER, "income", "Shop rent", 6000, "Sales", "Bank", "Kumar", "paid", False,
     dt(20), "kumar shop rent 6000 transfer pannittaan"),

    (str(uuid.uuid4()), USER, "income", "Vegetable supply", 2500, "Sales", "Cash", "Anbu", "unpaid", False,
     dt(8), "anbu kitta 2500 worth kaai kari vitten"),

    # Expenses — daily life
    (str(uuid.uuid4()), USER, "expense", "Rent", 9000, "Rent", "Bank", "", "paid", False,
     dt(1), "innaiku veettu rent 9000 bank la kattinen"),

    (str(uuid.uuid4()), USER, "expense", "Groceries", 850, "Food", "Cash", "", "paid", False,
     dt(1), "supermarket la grocery vaanginen 850 achu"),

    (str(uuid.uuid4()), USER, "expense", "Auto", 120, "Transport", "Cash", "", "paid", False,
     dt(0, 9), "auto ku 120 kotta"),

    (str(uuid.uuid4()), USER, "expense", "Chai and snacks", 80, "Food", "Cash", "", "paid", False,
     dt(0, 11), "tea snacks 80 achu"),

    (str(uuid.uuid4()), USER, "expense", "Mobile recharge", 299, "Utilities", "UPI", "", "paid", False,
     dt(3), "mobile recharge 299 panninen"),

    (str(uuid.uuid4()), USER, "expense", "Electricity bill", 650, "Utilities", "UPI", "", "paid", False,
     dt(4), "current bill 650 kattinen"),

    (str(uuid.uuid4()), USER, "expense", "Petrol", 500, "Transport", "Cash", "", "paid", False,
     dt(2), "bike ku petrol 500 pottaen"),

    (str(uuid.uuid4()), USER, "expense", "Dinner outside", 780, "Food", "UPI", "", "paid", False,
     dt(3), "family ku dinner outside 780 achu"),

    (str(uuid.uuid4()), USER, "expense", "Movie tickets", 500, "Entertainment", "UPI", "", "paid", False,
     dt(6), "cinema ticket rendu 500 kotta"),

    (str(uuid.uuid4()), USER, "expense", "Medicine", 340, "Health", "Cash", "", "paid", False,
     dt(7), "medicine vaanginen 340 achu"),

    (str(uuid.uuid4()), USER, "expense", "Vegetables", 300, "Food", "Cash", "", "paid", False,
     dt(0, 8), "kaai kari 300 vaanginaen"),

    (str(uuid.uuid4()), USER, "expense", "Milk", 180, "Food", "Cash", "", "paid", False,
     dt(1, 7), "paal 180 achu innaiku"),

    (str(uuid.uuid4()), USER, "expense", "Internet bill", 799, "Utilities", "UPI", "", "paid", False,
     dt(5), "internet bill 799 kattinen"),

    (str(uuid.uuid4()), USER, "expense", "Clothing", 1200, "Shopping", "UPI", "", "paid", False,
     dt(9), "kappu vaanga 1200 kotta"),

    (str(uuid.uuid4()), USER, "expense", "School fees", 3500, "Education", "Bank", "", "paid", False,
     dt(12), "payyan school fee 3500 kattinen"),

    (str(uuid.uuid4()), USER, "expense", "Gas cylinder", 1100, "Utilities", "Cash", "", "paid", False,
     dt(14), "gas cylinder 1100 kotta"),

    (str(uuid.uuid4()), USER, "expense", "Fruits", 250, "Food", "Cash", "", "paid", False,
     dt(0, 10), "pazham 250 vaanginaen"),

    (str(uuid.uuid4()), USER, "expense", "Gym membership", 800, "Health", "UPI", "", "paid", False,
     dt(16), "gym fee 800 kattinen"),

    (str(uuid.uuid4()), USER, "expense", "Books", 450, "Education", "UPI", "", "paid", False,
     dt(18), "payyan ku books 450 vaanginaen"),
]

cur.executemany("""
    INSERT INTO transactions
        (id,user_name,type,item,amount,category,payment_method,party,status,disputed,timestamp,original_text)
    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
""", transactions)

# ── Parties ────────────────────────────────────────────────────────────────
parties = [
    (str(uuid.uuid4()), USER, "Meena",  "+919876543210"),
    (str(uuid.uuid4()), USER, "Priya",  "+917548818921"),
    (str(uuid.uuid4()), USER, "Rajan",  "+918754321098"),
    (str(uuid.uuid4()), USER, "Kumar",  "+919012345678"),
    (str(uuid.uuid4()), USER, "Anbu",   "+916789012345"),
]
cur.executemany("INSERT INTO parties (id,user_name,name,phone) VALUES (%s,%s,%s,%s)", parties)

# ── Tracks ─────────────────────────────────────────────────────────────────
tracks = [
    (str(uuid.uuid4()), USER, "emi",  "Bike Loan",        5500, 2,
     (now+timedelta(days=6)).strftime("%Y-%m-%d"),   False, "pay",     "",      24),
    (str(uuid.uuid4()), USER, "goal", "Laptop fund",      30000, 8000,
     (now+timedelta(days=90)).strftime("%Y-%m-%d"),  False, "pay",    "",       0),
    (str(uuid.uuid4()), USER, "due",  "Meena shop dues",  8400, 0,
     (now-timedelta(days=2)).strftime("%Y-%m-%d"),   False, "receive","Meena",  0),
    (str(uuid.uuid4()), USER, "due",  "Electricity arrear",1200, 0,
     (now+timedelta(days=5)).strftime("%Y-%m-%d"),   False, "pay",    "",       0),
    (str(uuid.uuid4()), USER, "emi",  "Home loan",        12000, 8,
     (now+timedelta(days=15)).strftime("%Y-%m-%d"),  False, "pay",    "",      120),
]
cur.executemany("""
    INSERT INTO tracks (id,user_name,kind,title,amount,paid,due_date,done,direction,party,months)
    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
""", tracks)

# ── Call log ───────────────────────────────────────────────────────────────
call_logs = [
    (USER,"Meena", "+919876543210",8400, None,"no_answer","no_answer",
     "Phone edukavillai","","",(now-timedelta(days=3)).isoformat()),
    (USER,"Priya", "+917548818921",12000,None,"pending","promise_date",
     "January 5 ku kuduppaen","2027-01-05","",(now-timedelta(days=1)).isoformat()),
    (USER,"Anbu",  "+916789012345",2500, None,"paid","paid",
     "GPay pannittaen","","",(now-timedelta(days=5)).isoformat()),
]
cur.executemany("""
    INSERT INTO call_log
        (user_name,party_name,phone,total_amount,call_id,result,call_status,
         debtor_response,promise_date,transaction_ids,called_at)
    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
""", call_logs)

# ── Settings ───────────────────────────────────────────────────────────────
cur.execute("""
    INSERT INTO reminder_settings (user_name,min_amount,days_before_call,max_retries,call_hour,enabled)
    VALUES (%s,%s,%s,%s,%s,%s) ON CONFLICT (user_name) DO NOTHING
""", (USER, 500, 7, 3, 10, True))

conn.commit()
conn.close()
print("✓ Demo user (Meena) seeded with realistic Tamil data")
print(f"  Language: {LANG}")
print(f"  {len(transactions)} transactions with Tamil original_text")
print(f"  {len(parties)} parties with phone numbers")
print(f"  {len(tracks)} track items")
print(f"  {len(call_logs)} call log entries")

# What to do after a data breach

Internal procedure for the publisher (KVKK art. 12(5); Kurul decision 2019/10; `research.md` 2.5).
A breach is any case where personal data was, or may have been, obtained by someone unlawfully: a
leaked key, a database or storage bucket open to the internet, a stolen laptop with an export, a
provider reporting an incident.

1. **Hour 0: stop it.** Rotate the leaked secret (Supabase service-role key, `CRON_SECRET`,
   `STORE_WEBHOOK_SECRET`, the model key), close the open access, pause the affected function.
2. **Write it down** (keep this record even if the Kurul is not notified): when it happened,
   when you learned of it, what data (which tables and buckets), how many users, whether health
   data is involved, what was done.
3. **Within 72 hours of learning of it: notify the Kurul** with the "Veri İhlali Bildirim Formu"
   on kvkk.gov.tr (Veri İhlali Bildirimi). If something is not known yet, send what is known
   and complete it later; if 72 hours have passed, send it anyway with the reason for the delay.
4. **Tell the affected users** as soon as they are known: an e-mail and an in-app message in
   their language saying what happened, which of their data, what we did, what they can do, and
   whom to contact (h.qasemy@gmail.com; there is no postal address, at the owner's request).
5. **Providers**: if the breach is at Supabase, the model provider, RevenueCat, Expo or Google,
   ask them for their incident report; we stay responsible to the users and the Kurul (KVKK
   art. 12(2)).
6. **Afterwards**: fix the cause, add it to `specs/001-ai-dietitian-app/decisions.md`, keep the
   record of steps 2 to 4.

# Result guarantee: what the publisher does with a claim

> **Reviewed by the harness instead of a lawyer (D156, 30 December 2026).** The user-facing terms
> are `legal/{tr,en,de}/guarantee-terms.md`; the legal reasoning is `legal/research.md` section 4
> (lawful as a conditional refund with its conditions beside the promise; never a number of kilos
> in advertising). Refunds paid as a person come from the GVK 20/B bank account (section 5 there).
> Store steps were written from the stores' public rules and must be checked in the real consoles
> once the developer accounts exist.

The rule is FR-183 to FR-185: a claim that meets the conditions is honoured without further
questions. The store is asked first; if the money has not come back within 14 days, the
publisher pays it directly. The refund is the **first payment** in full, as the store reported it
(`guarantee_claims.amount` and `currency`). A direct refund costs the full price, because the
store keeps its share (research.md section 8).

## 1. A claim arrives

- The app has already checked the conditions (rules.ts `guarantee`) and written the row in
  `guarantee_claims` with status `requested`. The paid features ended for the user at that
  moment; the app told them to switch off renewal in the store.
- The publisher gets an e-mail "Sonuç garantisi talebi: <user id>" with the account, the amount
  and the figures (sent to `config.supportEmail` once an address and an e-mail provider exist).
  Until then, look at the open claims every working day:

```sql
select c.user_id, u.email, c.created_at, c.amount, c.currency
from public.guarantee_claims c join auth.users u on u.id = c.user_id
where c.status = 'requested' order by c.created_at;
```

- Day 0 is the claim's `created_at`. Everything below happens within 14 days of it.
- A purchase or renewal after the claim gives no access (D70) but cannot be refused by the store,
  so when the store-webhook log shows "GUARANTEE: RENEWAL (or INITIAL_PURCHASE) for user <id>, who
  has a guarantee claim", refund that charge in full by hand, the same way as below (store first,
  directly if the store has not refunded within 14 days), and remind the user to switch off
  renewal.

## 2. Ask the store (day 0 to 2)

Find the customer in RevenueCat by the user id (it is the app user id). The customer page shows
the store and the transaction of the first payment.

**App Store (iPhone).** The publisher cannot refund an Apple purchase; only the buyer can ask,
and Apple decides. Send the user the steps the same day (the app's refund sheet, board 105, shows
them too):

1. Open reportaproblem.apple.com and sign in with the Apple ID used for the purchase.
2. Choose "Request a refund" and the Dilim AI subscription.
3. Give the reason "Result guarantee of the app" and send.

**Google Play (Android).** The publisher refunds: in Play Console, Order management, find the
order of the first payment (its order id is the transaction id in RevenueCat), choose Refund, full
amount, and revoke the subscription. RevenueCat's customer page can do the same for Play
purchases. A Play refund normally reaches the user within a few days.

## 3. Watch for the store's refund (until day 14)

A store refund shows in RevenueCat as a refunded transaction (the webhook also receives a
cancellation with reason `CUSTOMER_SUPPORT`). When it appears, record it:

```sql
update public.guarantee_claims set status = 'refunded_by_store', resolved_at = now()
where user_id = '<user id>';
```

## 4. Pay directly if the store has not refunded (by day 14)

1. By day 14 at the latest, send the e-mail below in the user's language (`profiles.language`)
   from the support address. Bank details are asked for **only** in this case, only by e-mail,
   and never stored in the app or the database.
2. When the reply arrives, transfer the amount within 3 working days by bank transfer (EFT or
   FAST to the IBAN, in the name given). Use "Dilim AI sonuç garantisi" and the claim's date as the
   description. For another currency than TRY, pay the TRY equivalent on the day of payment, or
   ask the accountant.
3. Record it:

```sql
update public.guarantee_claims set status = 'paid_directly', resolved_at = now()
where user_id = '<user id>';
```

4. Keep in the accounting folder: the date, the user id, the amount, and the bank's transfer
   receipt. Delete the e-mail with the bank details once the transfer is confirmed; the receipt
   is the record (KVKK: keep the minimum).
5. If the user does not answer within 30 days, send one reminder. The claim stays `requested`;
   it is still owed.

If Apple refunds after a direct payment, the user has been paid twice: write to them and ask for
one amount back (the terms say so, `guarantee-terms.md` 5). If they do not pay it back, it is an
ordinary civil claim (unjust enrichment); for one subscription's price, let it go and record it.

`rejected` is only for a claim the app wrote by mistake (a defect in the app's data or code),
never for a doubt about the user's word (`guarantee-terms.md` 6). Reject only with the defect
written down in `decisions.md`, and tell the user why in writing.

## The e-mail that asks for bank details

Subject: **Dilim AI: iaden için banka bilgilerin**

> Merhaba,
>
> [TALEP TARİHİ] tarihinde Dilim AI sonuç garantisi kapsamında iade istedin. Mağaza 14 gün
> içinde iade etmediği için ilk ödemen olan [TUTAR] tutarını banka hesabına biz göndereceğiz.
>
> Bunun için bu e-postaya yanıt olarak şunları yazman yeterli:
>
> - Hesap sahibinin adı ve soyadı
> - IBAN
>
> Bilgiler yalnızca bu ödeme için kullanılır, uygulamada saklanmaz ve ödeme tamamlanınca silinir.
> Ödemeyi bilgiler bize ulaştıktan sonra 3 iş günü içinde yaparız. Başka bir şey yapman
> gerekmez.
>
> Mağaza bu arada iade ederse sana yazarız; iki kez ödeme almış olursan birini geri istememiz
> gerekir.
>
> [YAYINCI ADI], Dilim AI

Subject: **Dilim AI: bank details for your refund**

> Hello,
>
> On [CLAIM DATE] you asked for a refund under the Dilim AI result guarantee. The store has not
> refunded it within 14 days, so we will send your first payment of [AMOUNT] to your bank account
> ourselves.
>
> Please reply to this e-mail with:
>
> - the account holder's full name
> - the IBAN
>
> These details are used only for this payment, are not kept in the app, and are deleted once the
> payment is made. We pay within 3 working days of receiving them. Nothing else is needed from
> you.
>
> If the store refunds you in the meantime, we will let you know; if you are paid twice, we will
> have to ask for one amount back.
>
> [PUBLISHER NAME], Dilim AI

Subject: **Dilim AI: Bankdaten für deine Erstattung**

> Hallo,
>
> am [DATUM DES ANTRAGS] hast du im Rahmen der Ergebnisgarantie von Dilim AI eine Erstattung
> beantragt. Der Store hat sie nicht innerhalb von 14 Tagen erstattet, deshalb überweisen wir dir
> deine erste Zahlung von [BETRAG] selbst.
>
> Antworte dazu bitte auf diese E-Mail mit:
>
> - dem vollständigen Namen des Kontoinhabers
> - der IBAN
>
> Die Angaben werden nur für diese Zahlung verwendet, nicht in der App gespeichert und nach der
> Zahlung gelöscht. Wir zahlen innerhalb von 3 Werktagen nach Erhalt. Sonst musst du nichts tun.
>
> Erstattet der Store in der Zwischenzeit doch, melden wir uns; wurdest du doppelt bezahlt,
> müssen wir einen Betrag zurückfordern.
>
> [NAME DES HERAUSGEBERS], Dilim AI

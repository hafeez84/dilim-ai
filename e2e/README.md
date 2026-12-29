# Tap-through flows

Maestro flows the architect wrote while verifying stories 12 and 13 on the simulator
(19 December 2026). They are kept as they were run: each one starts on a screen that
`scripts/shot.py` opened first, and they do not launch the app or sign in.

```sh
# the stack, the functions with the stubs and Metro are running; the app is open on "iPhone 17e"
deno run -A --quiet --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=deniz-a@example.com --groups
python3 scripts/shot.py --signout
python3 scripts/shot.py --signin deniz-a@example.com <code printed by the fixture, or signInCode()>
xcrun simctl terminate "iPhone 17e" com.dilimai.app && xcrun simctl launch "iPhone 17e" com.dilimai.app   # after every change of user
python3 scripts/shot.py "/groups/<id of Haftada yarım kilo>" /tmp/feed.png --wait 4
maestro --device <udid of iPhone 17e> test e2e/groups-feed.yaml
```

| Flow | Opened first with `shot.py` | What it taps |
|---|---|---|
| `groups-join.yaml` | `/groups` | "Katıl" on the first public group; the feed opens |
| `groups-feed.yaml` | the feed of "Haftada yarım kilo" | like, write a post, the menu of one's own post, another's post: block popup (cancelled), report, a comment |
| `groups-report.yaml` | the same feed | report a comment from the comments sheet, then a post; both confirmations |
| `groups-block.yaml` | the same feed | block the author of the first post; the post disappears |
| `delete-own-post.yaml` | the same feed | write a post, its menu, "Gönderiyi sil": the popup (board 129), "Vazgeç" keeps it, then "Sil" deletes it |
| `post-length.yaml` | the same feed | a post of 500 typed characters (a leading space, 499 sent) is sendable, appears, and is deleted (f39) |
| `delete-own-comment.yaml` | the same feed | open a post's comments, write one, its menu, "Yorumu sil": the popup (board 130), "Vazgeç" keeps it, then "Sil" deletes it |
| `groups-new.yaml` | `/groups/new` | name a private group, create it, "Gruba git" |
| `group-menu-leave-private.yaml` | the feed of a private group the user does not own | the group menu, leave |
| `group-menu-delete.yaml` | the feed of a private group the user owns | the group menu, delete |
| `group-menu-share.yaml` | the feed of a private group | the group menu, "Davet bağlantısını paylaş": the iOS share sheet shows the invite link and Copy; a tap above it closes it |
| `group-menu-public.yaml` | the feed of a public group | the group menu has no share row; the leave popup's text |
| `groups-leave-from-list.yaml` | `/profile`, then `/groups` | join, leave, back: no second groups list |
| `invite-copy.yaml` | `/profile/invite` | "Kodu kopyala" and its toast |
| `signup-invite.yaml` + `signup-invite-code.yaml` | nothing: `e2e/signup-invite.sh` signs out, clears the answers and opens `dilimai://invite?code=…` | the welcome screen, every question of the onboarding (`signup-questions.yaml`, board 151 keeps the code the link put in the field), the plan and the account screen (`signup-plan.yaml`), the e-mail address, the code from the mail catcher, up to Today; the script then checks `profiles.invited_by` |
| `signup-existing-session.yaml` | the first question, with a session that has no plan (f47: the account made by the sign-in code on board 70, or one whose plan was never saved); `python3 scripts/shot.py "/(onboarding)/sex?preset=empty"` clears the answers first | every question of the onboarding (`signup-questions.yaml`, "Skip" on board 151), the account screen, "Continue with e-mail" saves the plan into the existing account with no second code; Today opens |

What was learned running them:
- A flow that taps right after a screen slides in needs `waitForAnimationToEnd`, or the tap lands
  where the element was a moment before.
- Maestro reads the accessibility tree. An element outside a view marked `accessibilityViewIsModal`
  is invisible to it (and to a screen reader), even when it is drawn: that is how the missing
  confirmation after reporting a comment was found.
- A text with its own accessibility label is found by the label, not by its text.
- `xcrun simctl openurl` shows the phone's "Open in Dilim AI?" dialog: tap "Open" first.
- A signed-out app on the build simulator is in English.
- The fixture's first post is liked by the reference user ("Beğen · 12" is the liked state).
- `env:` in a flow wins over `maestro test -e`: `signup-invite.yaml` and `signup-invite-code.yaml`
  take `EMAIL` and `CODE` from the command line only, which is what the script passes.
- The e-mail code is read from the Mailpit API (`http://127.0.0.1:54324`): no mail is sent, and the
  code is in the subject, "Dilim AI: 123456".
- The six-digit code's number pad has no dismiss button: "Verify" is tapped while it is up.


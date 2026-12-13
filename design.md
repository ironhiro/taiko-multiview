# Design — 태고 멀티뷰

A locked design system for the app's two screens: the multiview wall and the venue
editor. Every redesign of either reads this file first. Extend or amend it when the
system needs to grow; do not restyle one screen on its own.

## Genre
playful — custom theme, dark on purpose.

Vibe: **오락실 감성 — cabinet night, 돈·카, buttons you press.** The arcade is carried by
type, the roles of colour and the feel of controls, not by a light or busy ground: the
wall is watched for hours and video needs a dark surround.

## Macrostructure family
- App screens (multiview): **Catalogue** — a uniform wall of the same thing, the
  cabinets' streams, under a **marquee** header and above a one-line **credit** strip.
  다시보기 is the same catalogue of a past 회차, with thumbnails where the players were.
- Tool screens (venue editor): the same marquee and credit, with a venue list down the
  left and a tabbed form beside it.
- No marketing or content pages exist yet. When one does, it keeps the marquee voice.

## Theme
Custom, written in `frontend/src/tokens.css`.

- `--color-paper`    oklch(13% 0.03 270)  — cabinet night, the wall's ground
- `--color-paper-2`  oklch(17% 0.035 270) — marquee, credit strip, panels
- `--color-paper-3`  oklch(22% 0.04 270)  — raised: hovered and chosen controls
- `--color-rule`     oklch(30% 0.04 270)
- `--color-ink`      oklch(96% 0.01 270)
- `--color-ink-2`    oklch(79% 0.02 270)
- `--color-ink-3`    oklch(66% 0.025 270) — floor for readable text
- `--color-don`      oklch(64% 0.21 27)   — **on air**. The drum's 돈. Live badge, live counts.
- `--color-ka`       oklch(74% 0.14 230)  — **what the viewer chose**. The drum's 카.
  Chosen view and layout, the tile with sound, focus.
- `--venue-accent`   data, per venue      — **identity only**: the venue's lamp and logo.

Never swap these roles. Red is never a selection; blue is never "live"; a venue's own
colour never marks state.

## Typography
- Display: **Black Han Sans** 400 — signage. Wordmark, venue name, the live count.
  Three roles, no more.
- Body: **Pretendard Variable** 400 / 600 / 800.
- Data: **JetBrains Mono** 500 / 700 — cabinet labels, counts, times, layout names.
- Three families is the ceiling.

## Spacing
4-point named scale in `tokens.css` (`--space-3xs` … `--space-lg`). No raw values.

## Controls — the arcade button
Every button sits on a visible base (`--press-depth`, a darker edge below it) and sinks
into it when pressed: `translateY(var(--press-depth))` with the base collapsing,
`--dur-micro`, `--ease-out`. This is the system's one signature move; nothing else
bounces, glows or lifts.

- Radius: `--radius-control` 10px on buttons, `--radius-tile` 12px on tiles, pills 999px.
- Chosen state: `--color-ka` edge and text on `--color-paper-3`.
- Focus: 2px `--color-ka` ring, offset 2px, never animated.
- A control that leaves the page (the tile's 채팅 where it opens YouTube, the chat
  sidebar's 로그인하고 채팅) is a link dressed as the arcade button: same base, same press, no
  underline. It is never `aria-pressed` and never takes `--color-ka` - opening YouTube
  elsewhere is not a choice the wall remembers. Where the tile's 채팅 opens the chat
  sidebar instead, it is a button and is chosen (카) while the sidebar shows its chat.
- Narrow tiles drop a control's word before the row wraps: the icon stays, the
  accessible name keeps the full words.

## Tile labels
- The row reads: cabinet label, [tag], LIVE, viewers, then the controls (음소거, 채팅).
- **The row sits under the picture, on every device.** Nothing of ours is laid over the
  video, hovered or not: over it, the label and buttons covered YouTube's progress bar,
  its share and channel links, and the thumbnail. A tile is a 16:9 picture plus this
  row; the grid sizes tiles so that N rows of both fit the screen.
- **A clear shield lies over every player, on every device**, and the player is built
  without YouTube's controls (`controls=0`, no keys, no fullscreen, no annotations). A
  click or a tap on the picture lands on the shield: it pauses nothing, brings up nothing
  and leaves for YouTube through nothing. The shield has no action of its own - what a
  tile does is in its row - and a thumb on it scrolls or pinches the page as anywhere.
- **Behind live, LIVE gives its place to a way back.** When the picture has fallen more
  than 10 seconds behind the live edge (lib/liveLag.ts: measured against the least delay
  the player has shown, only while it plays on screen), the badge becomes an arcade button
  reading "12초 늦음 · 실시간으로" (`>>|` icon, the seconds in the data face, `--color-ink`).
  How far behind is seconds, then minutes and seconds ("3분 5초"), then from an hour on
  hours and minutes ("11시간 58분").
  Pressing it loads the broadcast afresh at the live edge and LIVE comes back. A plain
  button: falling behind is neither on air nor a choice, so no 돈 and no 카. Where a row
  drops its words, the icon and the seconds stay ("12초"); its name keeps the whole
  sentence. Like LIVE, it never goes.
- The row is one line. Viewers never wrap ("12,345명" stays whole), and nothing spills
  under the buttons.
- **The label keeps at least three letters and its ellipsis** ("THE…"), or its whole name
  if shorter; its full name is always in `title`.
- **Each row gives way by what it holds, tile by tile** - not by a width for the whole
  wall. "A1 · 10명 · 음소거 · 채팅" keeps its words on a 319px tile where a tagged
  "THE BASE 2 · 12,345명" has to drop them. As its room runs out, a row goes through, in
  order (`data-fit`, lib/rowFit.ts):
  1. `words` - the buttons with their words;
  2. `icons` - icons only, square (the Figma `narrow` form);
  3. `no-count` - the viewer count goes as well;
  4. `tight` - the icons lose their square;
  5. `snug` - the row's spacing closes up to the smallest step.
  The label is cut with its ellipsis all along. **The tag never goes**, nor LIVE.
- Phones held upright (a row 390px wide or less: iPhone SE, 15 Pro, Pixel 7) show the
  icons alone whatever the row holds; a phone held sideways follows the row.
- Measured on the longest row we list (tagged "THE BASE 2", LIVE, "12,345명", "소리 켜짐",
  "채팅"): it keeps "THE…" on every desktop tile from 188px, and on phone tiles from 198px
  (no phone held upright is narrower than 296px); below that it is cut further rather
  than lose its tag. The desktop figure holds on Linux too, whose Chromium rounds each
  glyph of the 11px label to a whole pixel: there a 184px tile, the floor on Windows with
  nothing to spare, keeps only "TH…".
- LIVE, the tag and the count are 10px on phones; the label is 14px there.
- The row's type follows the tile's width, not the window's height (in the grid; the
  `--text-tile-*` tokens stay vh-based for anything else), and a row measures itself
  again when its size, its content or the loaded fonts change - never per frame.
- A tag beside the label (today only 미등록, for a broadcast whose cabinet the settings
  do not list) is a neutral chip: `--color-paper-2` fill, `--color-rule-strong` inset
  edge, `--color-ink-2` text, body face. A tag describes the cabinet, not its state, so
  it never uses 돈, 카 or the venue colour.
- When space runs out the label is cut with an ellipsis first, down to its minimum, and
  the row gives way as above; the tag and LIVE keep their size throughout.

## Cabinets with no broadcast
- A cabinet with nothing on air takes no tile. After the tiles, at the end of the wall,
  one thin strip reads "방송 없음" and lists those cabinets as chips, in the venue's
  order. It wraps when the chips outrun one line; on a desktop one line is at most 48px.
- Neutral only: `--color-paper-2` fill, `--color-rule-strong` dashed edge, `--color-ink-3`
  title, chips edged in `--color-rule-strong` with `--color-ink-2` data-face labels. An
  empty cabinet is neither on air, nor chosen, nor the venue's identity - no 돈, 카 or
  venue colour.
- **A chip opens the cabinet's last broadcast** in 다시보기 (its newest finished one, played
  1×1). It says so the arcade way and no louder: a `--color-button` face on a 2px
  `--color-button-base` base (2px, not `--press-depth`: the chip is a line of type and the
  strip keeps to 48px), a circling-arrow icon in `--color-ink-3` before the label, the label
  to `--color-ink` and the edge to `--color-ink-3` on hover, sinking 2px when pressed. Its
  name says where it goes ("B3 지난 방송 보기"). On phones it is a thumb's height (2.25rem).
  Still no 돈, 카 or venue colour: pressing it is not a state the wall keeps.
- The strip always says "방송 없음": whether the venue is open is the credit strip's to
  say ("영업 종료 · 내일 10:00 오픈"), as it already does when nothing is on air.
- With nothing on air at all the wall is the strip alone, as wide as the chosen layout.
- Until the first live answer arrives nothing is known to be empty: every cabinet keeps
  its tile, blinking "불러오는 중", and the strip does not appear.
- The layout picker (1×1-4×4) and the automatic column shrink count tiles, which are the
  cabinets on air: 3×3 with two on air is two columns.

## Arranging the wall
- **편집** puts the viewer's own order on a venue's wall and takes cabinets off it. One
  arrangement per venue, in this browser alone (localStorage `taiko-multiview:wall-arrangement`,
  lib/wallArrangement.ts): every view of the venue (통합, each zone) puts its own cabinets in
  that one order, and a cabinet hidden in one is hidden in all.
- **Where 편집 is**: where 라이브 | 다시보기 is, for the same reason - on a computer in the credit
  strip, after the switch and before 새로고침, 2rem tall like them; on a phone at the end of the
  sticky bar's views' row (the views give it room and scroll; under 390px it keeps its icon
  alone), or for a venue with no views at the end of the switch's line in the credit strip. A
  phone held sideways keeps its one-line bar as it was: there the toggle would take its width
  from the venue tabs (an SE's went to nothing and stacked), so it sits in the credit strip just
  under the bar, its icon alone, before 새로고침. On a phone its touch area reaches 44px past its
  2.25rem face. No bar gains a row or a pixel, and the venue tabs keep their width. Not in 다시보기, which has no wall to arrange. An icon+text arcade
  button, chosen (카) while the wall is being arranged: a choice the wall keeps while it lasts.
- **While arranging**, a panel like the credit strip opens over the wall (`--color-paper-2`, a
  `--rule-hair` `--color-rule` edge under it): what to do in `--color-ink-2` and where it is kept
  in `--color-ink-3` (phones drop that second sentence), then 기본값으로 (forgets the venue's
  arrangement; not pressable while there is none) and 완료. Escape and 편집 again end it too.
- Each tile's row under its picture gives way to an edit row: the label, then 앞으로, 뒤로 and
  숨기기 as square icon-only arcade buttons, each named in full ("A3 앞으로"). The arrows point
  back and forward on a computer and up and down on a phone, whose wall is one column; there each
  button is 2.75rem (44px), within the row's 3.25rem. An arrow with nowhere to go keeps its place,
  unpressable. The eye is open while the cabinet is on the wall and struck through while hidden,
  as a layer list draws it.
- A mouse or a pen picks a tile up anywhere but its buttons and the others make room as it
  passes; the tile in hand takes a 카 bezel (the viewer's choice) and the `grab` cursor. A finger
  does not drag: a thumb on a tile scrolls the page as ever, and the arrows move it.
- The players carry on as they were - playing, muted or with the sound - under their shields,
  which keep every press and drag off the frames. Starting or ending the arrangement builds no
  player, and neither does moving a tile: the page keeps the tiles in the venue's order and the
  grid places them (`order`), since a frame moved in the page loads afresh.
- **A hidden cabinet** has no tile and no player on the wall, and no chip in "방송 없음"; its sound,
  if it had it, goes off and stays off. While arranging it shows in its place, dimmed: its
  thumbnail under `--color-scrim` with "숨김", a dashed `--color-rule-strong` bezel, its label in
  `--color-ink-3`, and the eye to show it again. In the "방송 없음" strip each chip hides or shows its
  cabinet instead of opening 다시보기, hidden ones on `--color-paper-2` in `--color-ink-3`.
- **So nothing simply goes missing**, the strip's line ends in "숨긴 기체 N" (`--color-ink-3`, the
  count in the data face) and 편집, a chip like the strip's others, while the view has hidden
  cabinets - the strip alone when nothing else is idle. Neutral throughout: hiding is neither on
  air nor a state of the wall's to mark in 카, and the venue colour marks no state.
- The order merges with what changes later: a cabinet the viewer's order does not know (added to
  the settings, or an unlisted one on air for the first time) goes straight after the cabinet
  before it in the venue's own order, wherever that one was moved - first, when nothing comes
  before it. A cabinet that leaves keeps its place in the order for when it comes back.
- Links still reach a hidden cabinet where it is not the wall: a 다시보기 link
  (`?mode=replay&cabinet=`) opens its broadcast as before. Only the wall leaves it out; the
  credit strip's "N개 송출 중" and the venue tabs still count it, since they say what the venue
  has on air.

## 크게 보기 (one large tile)
- **One tile large, the rest small**, for watching one game closely and the others at a glance.
  A layout like 1×1-4×4, kept like them in this browser alone (localStorage
  `taiko-multiview:spotlight`, `on`/`off`; lib/spotlight.ts); choosing an N×N layout (or Ctrl +, -,
  0) ends it. A storage that will not answer brings up the N×N grid.
- **Which tile is large follows the sound**: the tile holding it, and with nobody holding it the
  first tile in the wall's order (the viewer's, "Arranging the wall"). A hidden cabinet has no
  tile and is never large; hiding the large one takes its sound, so the first tile is large next.
  The large tile carries no mark of its own: its 카 bezel is the sound's, as on any tile.
- **Nothing is built to move it.** The page keeps every tile where it is and the grid places the
  large one (`grid-area`), as it places the viewer's order (`order`); the tiles glide there as
  they do between layouts.
- **Where 크게 보기 is**: nowhere it would change the screen of someone who never chooses it,
  whatever the credit strip says. After 편집 in the credit strip only where the strip has room for
  it beside the longest thing it says - one line of 오늘 휴무 · 12. 25. 10:00 오픈, 지난 방송 보기,
  API 키 없음 · 공개 페이지로 확인 and the time: a computer 70rem (1,120px) wide and up, an
  icon+text arcade button 2rem tall like 편집 (that line takes the strip to 1,104px with it, 996px
  without; the marquee has 31px to spare on a 1280px laptop, so it is not there); a phone held
  sideways with 48rem inside the strip, measured inside its padding so the notch counts, its icon
  alone (2.25rem, a 44px touch area; the line needs 768px with it); a phone's line of its own for a
  venue with no views. Elsewhere only while 편집 is on: after the layouts in the marquee on a
  narrower computer (two or three rows there, the layouts' row with room to spare), after 편집 in
  the views' row on a phone held upright (the row gives up 44px only while the wall is arranged;
  the edit bar has none to give on a 360-380px phone without a third line), in the bar 편집 opens,
  before 기본값으로, on a phone held sideways whose strip is too narrow. No bar gains a row or a
  pixel, editing or not. Chosen while arranging, it changes nothing in sight until 완료, so the
  edit bar's hint says what 완료 will do instead (완료하면 크게 보기로 바뀝니다 / 가 꺼집니다).
  Chosen (카) while the wall is laid out so. Not in 다시보기. The icon is the layout drawn: one
  large square top left, small ones down its right and along the bottom.
- **A computer** (lib/spotlight.ts, `spotlightGrid`): the small tiles keep the grid's own sizing
  (each a 16:9 picture over its row, `--tile-width` from the wall's box); the large tile covers
  2×2 or 3×3 of their places in the top left corner, so its picture is at least four small ones,
  and the small ones fill the places to its right and then the rows under it, in the wall's
  order. Every row fits the screen; of the layouts that do, the wall takes the one showing the
  most picture, large and small together - more columns on a wide window, fewer beside the chat.
  From four small tiles on it is an L (a row under the large tile as well as a column beside it);
  up to three sit beside it alone. Nine on a 1440×900 or 1280×720 screen: the large tile 2×2 in
  four columns, two columns of two beside it and a row of four under it. The large tile's place is
  taller than it by the small rows' extra label rows, and it keeps to the top of it.
- **A phone held upright**: the large tile across the top, sticking under the sticky marquee while
  the small ones scroll by under it two to a row; `--color-paper` spreads `--space-xs` round it so
  nothing shows past its edges. A small tile under it counts as unseen, as one under the marquee
  does, so the two playing slots go to the large tile and the small one most in sight; the four
  players and the slots are the phone's as ever.
- **Held sideways**: across the top it would be the whole screen, so the large tile takes the left
  two thirds - no taller than the screen at 16:9 - and sticks at the top while the small ones
  scroll by in one column beside it.
- **While arranging** the wall is the plain N×N grid, so the order is read as it is moved; 완료
  brings 크게 보기 back. With one tile on the wall there is nothing to make large.

## 다시보기 (past broadcasts)
- **Mode switch** `라이브 | 다시보기`: two view-chip buttons, the chosen one 카. It is not a
  view - a view is part of the venue's wall, and 다시보기 is not the wall - so it never joins
  the 통합·구역 chips.
  - On a computer it sits in the **credit strip, left of 새로고침**, as tall as 새로고침
    (2rem) so the strip keeps its height. Not in the marquee: the marquee has 31px to spare
    for TAIKO LABS at 1280px and 117px at 1366px, and the switch takes about 157px, so it
    would push the marquee to a second row and shrink every tile on those laptops.
  - On a phone it opens the **views' row** of the sticky bar, with a `--rule-hair`
    `--color-rule` line after it; the bar gains no row. A venue with no views has no such
    row, so there it takes a line of its own at the end of the credit strip, which scrolls
    away, rather than a row of the sticky bar.
  - In 다시보기 the view and layout pickers step aside; the venue tabs stay and choose the
    venue as on the wall.
- **The mode lives in the address only** (`?venue=…&mode=replay&date=…&session=…&cabinet=…`).
  A page opened without `mode=replay` is always the wall; nothing remembers the last mode.
- **Which days**: today, if anything has finished, and the seven most recent days before it
  that had broadcasts, looking at most 30 days back. A venue streaming daily shows its last
  week; one streaming now and then shows its last seven days on air within the month. So
  there are at most eight day chips, and they need not be consecutive.
- **The screen**: a row of day chips ("오늘", "어제", then "10.6 월"; the full date in
  `title`), a row of 회차 chips ("1부", "2부" when the titles say 부, else "1회"), each labelled
  in `--color-ink-3` (날짜, 회차), chosen 카; then the 회차's cabinets as a catalogue of
  **replay cards** in the venue's order, unlisted cabinets last with the 미등록 tag. Phones
  keep each chip row to one line that scrolls sideways, and put two cards to a row from
  375px (one on a 320px SE).
- **Replay card** = a wall tile you press: the tile's bezel (`--rule-mark` `--color-rule`,
  `--radius-tile`), a 16:9 thumbnail (YouTube's 320px one; the 480px one cropped to 16:9
  where wider), and under it the row: cabinet label (data face, 700) and the hours
  ("17:00–23:05", data face, `--color-ink-3`). A round play mark (`--color-scrim` fill,
  `--color-ink-3` edge) sits in the picture's lower right. It does not sink - it is a
  picture - but its edge goes to `--color-ink-3` on hover. Pictures only: no player is
  built until one is pressed.
- **Replay player** = one broadcast, 1×1, the only player on the page: a header row (목록 -
  an icon+text arcade button with a back chevron; the cabinet in the data face at
  `--text-md`, the day, 회차 and hours under or beside it in `--color-ink-2`; YouTube - an
  arcade link to the broadcast's page, icon-only on phones) over the picture in a tile
  bezel, as large as the stage allows at 16:9. 목록, Escape and the browser's Back return to
  the list. A broadcast the venue will not let be embedded shows its thumbnail dimmed with
  a line saying so and "YouTube에서 보기" instead of a player. No chat in 다시보기.
- **Credit strip**: when the venue is closed and nothing is on air, "지난 방송 보기" follows
  "영업 종료 · 내일 10:00 오픈" - an underlined link in `--color-ink-2` (to `--color-ink` on
  hover), a way in rather than a state, so never 돈 or 카.
- Back on the wall, the layout and the tile with the sound are as they were; the players are
  built again.

## 후원하기 (support link)
- **Where the server has an address for it** (`Support:Url`), a link ends the credit strip's line,
  after the time; where it has none the page has no trace of it. It opens the address in a new tab
  (the desktop shell hands it to the browser).
- **At a KakaoPay address it is KakaoPay's own button** (`kakaopay.com` or a host under it,
  lib/supportLink.ts), whose terms allow their image alone: `public/kakaopay/btn_send_tiny.png` as
  they give it out, 140×32, served from here. Never scaled, recoloured, rounded, shadowed or faded,
  and it neither sinks nor changes on hover. Its yellow and its pill shape are KakaoPay's brand and
  live inside that image only: no token, and no control of ours takes either. The focus ring is
  ours, outside the image. Before it, "서버비 후원" in the time's type (`--text-xs`,
  `--color-ink-3`).
- **At any other address it is the word "후원하기"**, as quiet as "지난 방송 보기": the same underlined
  `--text-xs` link in `--color-ink-2` (to `--color-ink` on hover). Not a button, no icon. On a phone
  a thumb reaches it `--space-2xs` past its word, above and to the sides, and `--space-3xs` below.
- Either way never 돈 or 카, and nothing about what a supporter gets, since nothing is given.
- Only in the credit strip: never on a tile, over a player or in the marquee (YouTube's terms on
  what may be put on and sold around its player).
- **What gives way to it**, in order: "서버비 후원" under 85rem (1,360px), the time
  ("오후 2:15:00 기준") under 80rem (1,280px), every phone included. The link never goes. Without an
  address the time is there at every width, as ever.
- **It makes the strip no taller, but for one case.** KakaoPay's button closes up what is round it
  (`--space-xs` between the strip's items; on a phone under 375px `--space-2xs`, in 새로고침's
  sides too; under 344px no lamp), and the plain link's line is 15px on a phone, so that a second
  one stays within 새로고침's 2.25rem. The case: a phone held upright while the venue is closed,
  where "영업 종료 · 내일 10:00 오픈", the 140px button and 새로고침 are wider than any phone, and the
  button takes a line of its own, 15px more (the strip scrolls away with the page there).

## Chat sidebar
- A computer's browser window 1024px wide or more opens a tile's chat beside the wall: one
  broadcast's chat in a column down the right, between the marquee and the credit strip,
  which keep the full width. One chat at a time; another tile's 채팅 moves it there, pressing
  the same 채팅 again leaves it as it is.
- What the column holds is the server's to say. Where it offers Google sign-in, the chat is
  our own - read and written through the server - and nothing of YouTube's is framed: no
  embedded chat, no 로그인하고 채팅, no hint. Where it does not (production today), the column
  is YouTube's embedded chat, as it always was. The page asks as it loads, so the column opens
  straight to the one or the other; until the answer is in it holds the header alone, and an
  answer slower than 1.5 seconds gets the embedded chat.
- Width `clamp(20rem, 25vw, 25rem)` (320-400px), about YouTube's own pop-out chat (420px).
  Up to 1920x1080 the wall is sized by the window's height and the sidebar takes the room
  beside it, so the tiles keep their size; at 1024px a 3×3 wall's tiles stay above 188px.
- A panel like the marquee: `--color-paper-2`, a `--rule-mark` `--color-rule` edge on its
  left, a header with the cabinet (data face, `--color-ink`) and "채팅" (`--color-ink-2`),
  and 닫기 (an icon-only arcade button) at its end.

### Without Google sign-in on the server
- The embedded chat (dark theme), and in the header, before 닫기, 로그인하고 채팅 (a link:
  Google's sign-in for YouTube in a window of its own, arriving at YouTube's pop-out chat;
  signed in, straight to the chat). Its words say what a viewer gets, not how: "팝아웃" told
  nobody it was the way to sign in.
- Over the chat, under the header, a hint in `--color-ink-2` (words kept whole,
  `keep-all`): "입력란이 없거나 채팅 안의 로그인 버튼이 반응하지 않으면 ‘로그인하고 채팅’을
  누르세요." The chat's own "채팅하려면 로그인" takes the whole window to Google, so the
  frame's sandbox stops it, and the hint sends the viewer to the header instead.
- 로그인하고 채팅 is always there with the frame: whether the viewer is signed in to YouTube,
  and whether the browser lets that reach the framed chat (a Chrome signed in to YouTube did,
  measured; Safari, Firefox and private windows keep youtube.com's cookies from other sites'
  frames), cannot be seen from the page. Back from that window, the chat is loaded once more,
  so a sign-in the frame does get shows its input.

### With Google sign-in on the server
- Signed out, the column under the header is the way in, in its middle: a line in
  `--color-ink-2`, `--text-sm`, words kept whole, at most 16rem wide and in lines of about the
  same length (no last line of one word) - "로그인하면 이 방송의 채팅을 보고 쓸 수
  있습니다." - and under it "Google로 로그인", an arcade link a size up from the header's
  (`--text-sm`, 2.5rem high): a whole-page visit to Google, back to the same page with the
  same tile's chat open. It names `tabindex="0"`, so Tab from 닫기 reaches it in Safari too.
  A sign-in that came back failed says so under it, in `--color-warn`.
- Signed in, our own chat takes the whole column under the header. Top to bottom: who is
  signed in (name, `--color-ink`, cut short on one line) and 로그아웃; the messages, filling
  what is left (author in `--color-ink` 700, a pill word beside the channel's 소유자 and its
  운영자 in `--color-ink-2` on a `--color-rule-strong` hairline, text in `--color-ink`, long
  words broken rather than widening the column, the newest 200 kept); and at the foot the
  box to write in, with 보내기 and a count to 200 (data face, `--color-ink-3`,
  `--color-warn` past it), and a short line in `--color-warn` when a message does not go,
  the words left in the box. The list is read, not chosen: nothing in it is 카, and nothing
  but on air is 돈.
- The list follows new messages while the viewer is at its bottom. Scrolled up to read, it
  stays where it is, and "새 메시지 N" (an arcade button over the bottom of the list, an
  arrow and the count) takes them back down. A message they send takes them down too. The
  list takes the Tab key, with the system's focus ring drawn inside its edges, so the arrow
  and page keys scroll it.
- A note under the box goes as soon as the words change. A message turned down locks
  nothing; only the chat ending (the reads stop) closes the box.
- 로그아웃 signs this browser out, nothing more: the viewer's other browsers and devices stay
  signed in, as on most sites. Signed out, the column is the way in again.

### Either way
- The tile whose chat it is shows it on its 채팅 alone (카, chosen) - not on its bezel,
  which is the sound's.
- It closes when its broadcast leaves the wall (ended, another venue or view) and when the
  window gets narrower than 1024px; it does not come back on its own.
- Phones, tablets, narrower windows and the desktop shell have no sidebar: phones and
  tablets open the broadcast's page (the YouTube app), the rest YouTube's pop-out chat.

## Motion
- Easings `--ease-out` / `--ease-in` / `--ease-in-out`; durations `--dur-micro` 120ms,
  `--dur-short` 220ms.
- Allowed: the button press, the tile glide when the layout changes, and the attract
  blink - a hard `steps(1)` on/off of "NOW LOADING" / "불러오는 중" while a tile waits.
  A loading tile shows its stream's thumbnail under a scrim, never a black box.
- Reduced motion: all three collapse to an instant change; the blink stops.

## Microinteractions stance
- Silent success; status goes to the credit strip, never a toast.
- One tile holds the sound.

## Per-screen allowances
- The wall MAY scroll when cabinets outnumber the chosen layout.
- The editor MAY use dense tables; every input still meets the control rules above.
- No imagery beyond the streams and venue logos.

## What screens MUST share
- The marquee header and the credit strip.
- Black Han Sans for the wordmark and venue name.
- The 돈 / 카 / venue colour roles.
- The arcade button.

## What screens MAY differ on
- What sits between marquee and credit: the wall, or the editor's list and form.
- Density: the editor is denser than the wall.

## Phones
The marquee compresses to a brand row and scrolling rows of venues and views; the credit
strip moves under it. One tile to a row; only on-screen tiles play.
The tile's row under the picture is taller there (`--tile-bar` 3.25rem, 2.25rem buttons)
so a thumb has room; the "방송 없음" strip wraps its chips.

## Figma 대응
The Figma file (`시안`, `Components` pages) and the code use the same names and units, in
place of Code Connect. Figma set its type in Noto Sans KR because Pretendard would not
load there; this file and `tokens.css` win wherever the two differ.

| Figma component | Code | Props / variants |
|---|---|---|
| ArcadeButton | `frontend/src/components/ArcadeButton.tsx` (`ArcadeButton`, `ArcadeLink`); `.arcade-button` in `styles.css` | state default/hover/pressed/focus/disabled = CSS `:hover`/`:active`/`:focus-visible`/`:disabled`; chosen = `chosen` prop (`aria-pressed`, 카). content text / icon+text / icon-only = `content` prop (inferred from `icon`; icon-only keeps `label` as the accessible name). Label = `label`, Icon = `icon` |
| LiveBadge | `frontend/src/components/LiveBadge.tsx` (`.tile__badge`) | none |
| TagChip | `frontend/src/components/TagChip.tsx` (`.tile__tag`) | Label = `label`, default 미등록 |
| IdleChip | `frontend/src/components/IdleStrip.tsx` (`IdleChip`, `.idle-chip`; pressable `.idle-chip--replay`) | Cabinet = `cabinet`; pressable (opens 다시보기) = `onOpen` given |
| IdleStrip | `frontend/src/components/IdleStrip.tsx` (`IdleStrip`, `.idle-strip`) | title (default 방송 없음), `cabinets` (`{ id, label }`); chips pressable = `onOpenReplay` given |
| ModeSwitch | `frontend/src/components/ModeSwitch.tsx` (`.control-group--mode`, `.mode-switch__option`, styled as the view chip `.choice` but its own class) | mode live/replay = `mode` (chosen = `aria-pressed`, 카); where = `placement` credit (computer; phone too with `onPhone`, a venue without views) / marquee (phone views' row) |
| ReplayDayChip, ReplaySessionChip | `frontend/src/components/ReplayView.tsx` (`.replay__day`, `.replay__session`, each a `.choice`) | chosen = `aria-pressed` (카); labels from `lib/replayRoute.ts` (`dayLabel`, `sessionLabel`) |
| ReplayCard | `frontend/src/components/ReplayView.tsx` (`ReplayCard`, `.replay-card`) | Cabinet = `label`, hours = `time`, 미등록 = no `stationId` (TagChip); state default/hover/focus = CSS |
| ReplayPlayer | `frontend/src/components/ReplayPlayer.tsx` (`.replay-player`, `data-testid="replay-player"`) | Cabinet = `label`, when = `when`, embeddable/blocked = `broadcast.embeddable`; 목록 = `ArcadeButton` icon+text, YouTube = `ArcadeLink` (icon-only on phones) |
| ReplayLink (credit) | `frontend/src/App.tsx` (`.credit__replay`) | none |
| SupportLink (credit) | `frontend/src/components/SupportLink.tsx` (`.credit__support`; KakaoPay `.credit__kakaopay`, `.credit__kakaopay-button`) | shown = the server's `supportUrl` (`/api/venues`); KakaoPay's button / plain link = `isKakaoPayAddress(address)` (`lib/supportLink.ts`), which also puts `credit--kakaopay` on the strip; with either the time is `.credit__updated--wide-only` |
| TileLabelRow | `frontend/src/components/TileLabelRow.tsx` (`.tile__row`) | sound off/on = `sound`; LIVE / behind live = `behindLive` (`{ seconds, onBackToLive }`, `.tile__control--lag`, `data-testid="tile-to-live"`); width regular/narrow = not a prop: each row measures itself (`data-fit` words/icons/no-count/tight/snug, `lib/rowFit.ts`), and phones upright (row ≤390px) keep the icons alone; Cabinet = `cabinet`, Viewers = `viewers`, Tag = `tag` |
| Tile | `frontend/src/components/PlayerTile.tsx` (`.grid-view .tile`) | device desktop/phone = the phone media block in `styles.css`, not a prop |
| ChatLink | `frontend/src/components/ChatLink.tsx` (`ChatLink`, an `ArcadeLink`) | in tab (the broadcast's page) / popup (YouTube's pop-out chat) = `inTab`; popup starting at the sign-in = `signIn`; Label = `label`, Icon = `icon`, accessible name = `name` |
| TileChatButton (sidebar) | `frontend/src/components/PlayerTile.tsx` (`SidebarChatButton`, `.tile__control--chat`, `data-testid="tile-chat"`) | chosen = sidebar shows this tile's chat (`aria-pressed`, 카) |
| ChatSidebar | `frontend/src/components/ChatSidebar.tsx` (`.chat-sidebar`, `data-testid="chat-sidebar"`); when it shows, `lib/chatSidebar.ts` | Cabinet = `label`, the broadcast = `stream`; 로그인하고 채팅 = `ChatLink` with `signIn`, 닫기 = icon-only `ArcadeButton`; what the column holds = `sidebarContent` (`lib/chatSidebar.ts`): the frame without the server's sign-in, `ChatSignIn` (`.chat-account`, `ChatAccount.tsx`) signed out and `ChatRoom` (`.chat-room`) signed in with it |
| WallEditToggle | `frontend/src/components/WallEdit.tsx` (`WallEditToggle`, `.wall-edit-toggle`, `data-testid="wall-edit-credit"` / `"wall-edit-marquee"`) | chosen = arranging (`aria-pressed`, 카); where = `placement` credit (computer; phone with no views, inside `ModeSwitch`) / marquee (phone views' row) |
| WallEditBar | `frontend/src/components/WallEdit.tsx` (`.wall-editbar`, `data-testid="wall-editbar"`) | drag hint = `canDrag`; `children` before 기본값으로 (크게 보기 on a narrow phone held sideways); hint = what 완료 does to 크게 보기 once it was chosen there (`spotlight`, `wall-edit-hint`); 기본값으로 (`wall-edit-reset`, disabled = nothing arranged), 완료 (`wall-edit-done`) |
| TileEditRow, HiddenTile | `frontend/src/components/WallEdit.tsx` (`.tile-edit`, `.tile--hidden`, `.tile--dragging`) | `controls` = `TileEditControls` (`tile-earlier`, `tile-later`, `tile-hide`); hidden = `controls.hidden` |
| SpotlightToggle | `frontend/src/components/LayoutPicker.tsx` (`SpotlightToggle`, `.spotlight-toggle`, `data-testid="spotlight-credit"` / `"spotlight-marquee"` / `"spotlight-editbar"`) | chosen = 크게 보기 (`aria-pressed`, 카); where = `placement` credit (computer ≥ 70rem: icon+text; phone sideways with room, or no views: icon-only) / marquee (while 편집 is on: narrower computer, icon+text; phone held upright, icon-only) / editbar (phone sideways without room, `WallEditBar`'s children) |
| Tile (large) | `frontend/src/components/PlayerTile.tsx` (`spotlight` → `.tile--spotlight`), placed by `GridView` (`.grid-view--spotlight`, `--spotlight-span`, `--grid-rows`) | which = `lib/spotlight.ts` `spotlightTileId`; grid = `spotlightGrid` |
| HiddenNote | `frontend/src/components/IdleStrip.tsx` (`.idle-strip__hidden`, `data-testid="wall-hidden-note"`) | count = `hidden.count`; 편집 = `hidden.onEdit`; edit chips = `editing` |
| VenueTab, ViewChip, LayoutChip (header) | `VenueTabs.tsx` (`.venue-tab`), `ViewPicker.tsx` (`.choice`), `LayoutPicker.tsx` (`.layout-picker__option`) | names only for now; they already share the arcade button rules in `styles.css` |

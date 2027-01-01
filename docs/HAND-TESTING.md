# Hand testing

The automated checks cover three browser engines, but they cannot judge what a
screen reader says, how an input method composes text, how a real finger
behaves, or what another application puts on the clipboard. This is the script
for those checks. Run it before a release that changes editing behavior, and
record the result at the bottom.

Mark a step as failed only if the behavior differs from its "Expect" line. A
step that says **Record** has no known right answer yet: write down exactly what
happened (what was spoken, what appeared), because the answer is what this pass
is for. The results go to the issues named in each section and to
[KNOWN-ISSUES.md](KNOWN-ISSUES.md) and [SUPPORT.md](SUPPORT.md).

## What has been run, and what has not

| Area | Run by hand | Not run | Issue |
| --- | --- | --- | --- |
| Android phone | The "Phone and tablet" steps 0 to 12 on 2026-11-10, a Pixel 10 XL Pro, Chrome 156 and Firefox 159 ([SUPPORT.md](SUPPORT.md#touch-and-phones)) The second pass on 2026-12-16, a Pixel 11 Pro XL in Chrome: steps 0 to 6 and 8 to 13 (image upload, with a delay, a failure and a cancel), 14, 15, 17 and 19, pasting text and a photo, and full screen: no failure was reported. Steps 7, 16 and 18, and the answers for the steps marked Record (14 and 17), were not written down | TalkBack, Firefox on this phone, an Android tablet | [#83](https://github.com/rathkit/rte/issues/83) |
| iPhone, iPad | Nothing | All of it, with Safari and with the keyboard attached to an iPad | [#83](https://github.com/rathkit/rte/issues/83) |
| Screen readers | Nothing | Every pairing below | [#18](https://github.com/rathkit/rte/issues/18) |
| Input methods | Autocorrect on one Android phone | A real input method on macOS, Windows, iOS and Android | [#17](https://github.com/rathkit/rte/issues/17) |
| Paste from real applications | The captured pastes in `fixtures/paste/` (made from real copies, then scrubbed) | Each application below, pasted live | |

## Before you start

You need one of these pages, served from a built checkout (`pnpm build`, then
`node tools/conformance/serve.mjs`, or with `--lan` for a phone, see "Phone and
tablet"):

| Page (after the printed address) | What it has | Use it for |
| --- | --- | --- |
| `/ui/demo/` | Four editors: the first with the toolbar, the second with the selection toolbar and the context menu, the third with a 12-character limit, the fourth the custom element | The screen reader, input method, zoom and phone steps |
| `/ui/demo/hand-test.html` | One editor with an upload function (to the server's own loopback upload server, `/__uploads/`), full screen, the selection toolbar, the context menu, `@` suggestions and Markdown paste | Image upload, suggestions, full screen and the paste steps. Add `?alt=1` to require a description for every image, `?fail=503` to make every upload fail, `?delay=2000` to hold each upload for two seconds, `?theme=dark` or `?theme=high-contrast` for those themes |
| `/ui/demo/events.html` | An event recorder: pointer, key, input, composition and selection events, shown on the page and sent to the terminal that runs the server (`--lan` only; nothing is saved) | Finding out what a keyboard or browser really sends when something behaves differently from the browser checks |
| `/ui/demo/languages.html` | The interface in the shipped test language packs, including a right-to-left one | The right-to-left steps |

Every address needs its trailing slash or its file name as shown. Note the
build or commit you tested, the device or program with its version, and the
browser with its version.

## Screen readers

Pairings to cover: VoiceOver with Safari (macOS and iOS), NVDA with Firefox and
Chrome (Windows), TalkBack with Chrome (Android). JAWS if available. Speech
differs between pairings, so a step is run once per pairing and each result is
recorded with its pairing.

Turning one on:

- VoiceOver on macOS: Cmd+F5. On iPhone and iPad: Settings, Accessibility,
  VoiceOver (or the accessibility shortcut, a triple press of the side button).
- NVDA on Windows: free download; the default settings, and speech viewer on
  (NVDA menu, Tools, Speech viewer) so the words can be copied into the record.
- TalkBack on Android: Settings, Accessibility, TalkBack. Swipe right and left
  to move, double-tap to activate. On a phone, also try it with a hardware
  keyboard attached.

Use `/ui/demo/` for steps 1 to 14 and `/ui/demo/hand-test.html` for the rest.

1. Move to the editor. Expect: it is announced as a multi-line text box with an
   accessible name.
2. Type a sentence. Expect: characters are echoed; no duplicate speech.
3. Press Mod-B, type, press Mod-B. Expect: bold on and off are announced or
   the state is available on the toolbar button (pressed state).
4. Move into a heading, a list item and a quote. Expect: the role and level are
   announced (heading level 2, list item, quote).
5. Move through a table with Tab. Expect: row and column are announced; header
   cells are identified as headers.
6. Select an image and read its alt text. Expect: alt text is read; the
   caption is read once, not twice. Select an image whose description is empty
   (a decorative image). Expect: it is skipped or announced as decorative, not
   read by its file name.
7. Open the Link dialog from the toolbar. Expect: focus moves into the dialog,
   fields have labels, Escape closes it and focus returns to the editor.
8. Open a menu button with the keyboard (Enter or Space, arrows, Escape).
   Expect: items are announced with their shortcut; focus returns on close.
9. Open the find bar (Mod-F), type a word that occurs three times, and press
   Enter. Expect: the count is announced when it changes, and which match it is
   ("2 of 3"). Then replace one match, and turn on wrap-around (search past the
   last match back to the first), search in the selection, and accent folding
   (find "cafe" in "café"). **Record** what is spoken for each; this is the
   find announcement pass of [#36](https://github.com/rathkit/rte/issues/36).
10. With the selection toolbar on (the second editor), select a word and press
    Alt+F10. Expect: the toolbar is announced by name, the arrow keys move
    between controls and each is announced with its pressed state; Escape
    returns to the text.
11. With the context menu on, open it with the right button and with the menu
    key. Expect: it is announced as a menu, entries are read with their keys,
    and Escape returns to the text. (The automated checks cannot press the key
    in Firefox and WebKit, so run this one in each of them.)
12. In a read-only editor, and in a disabled one. Expect: read-only is
    announced as read-only and the text can still be read and selected.
    **Record** how a disabled one is announced.
13. Press Mod-Z after typing and after a paste. **Record** whether the result
    is spoken.
14. Open the keyboard shortcuts dialog. Expect: every shortcut is read with its
    command; the line about leaving the writing area (Escape, then Tab) is
    read.

On `/ui/demo/hand-test.html`:

15. Open the Image dialog. Expect: the dialog is announced by name; the two
    tabs are announced as tabs ("Upload", "By address", selected state) and
    the arrow keys move between them; the file control is announced as a
    button or file chooser with its label; Escape closes it and the focus
    returns to the Image button.
16. On the Upload tab, choose a file. Expect: the note under the control is
    spoken ("cat.png, 24 KB chosen") without moving the focus. Choose a file
    that is not an image. Expect: the problem is spoken and the control is
    marked invalid.
17. Send the file with a description. **Record** how the progress is announced
    (the upload list has a row for each file, with a progress bar and a note). Then add
    `?fail=503`, send again, and Expect: the failure reason is spoken, and the
    Try again and Remove buttons are reachable by keyboard and named.
18. Add `?alt=1`, open the Image dialog and try to send without a description.
    Expect: the message is spoken, the description field is marked invalid and
    has the focus. Tick Decorative and send. Expect: it goes.
19. Type `@a`. Expect: the number of suggestions is announced ("1 suggestion"),
    moving with the arrow keys speaks the highlighted option, Enter puts it in
    and Escape closes the list. **Record** whether the highlighted option is
    spoken at all in each pairing (a listbox next to an editable region is
    followed unevenly; [suggestions](guides/suggestions.md)).
20. Press the Full screen button, then Escape. Expect: the button is announced
    as pressed and not pressed. **Record** where the focus is after each, and
    whether anything behind the editor is still read while it fills the window.
21. Put the caret in a code block. **Record** what is spoken (the language of
    the block is not announced; [CODE-BLOCKS.md](CODE-BLOCKS.md)).

Other plugins, when the page has them (`footnotes()` is in the standard editor;
collapsible sections need `details()`; embeds need a provider):

22. Collapsible section: move onto its summary and open and close it with
    Alt+Enter. Expect: the section is a group named by its summary. **Record**
    whether the open or closed state is spoken (it is not exposed as a button
    inside the editable area; [collapsible sections](guides/collapsible-sections.md)).
23. Footnotes: see "Footnotes" below, step 4.
24. Embeds: see "Embeds" below.

## Input methods

Use a Japanese or Chinese pinyin input method on macOS and Windows, a Korean one
if available, and the phone keyboards of iOS and Android (typing with
prediction, swipe typing, and dictation). Use `/ui/demo/events.html` when
something is unclear, and note what it recorded.

1. Compose text mid-paragraph. Expect: the composition underline shows, the
   document does not change until commit, and the commit lands at the caret.
2. Compose inside a table cell, a list item and a quote. Expect: same.
3. Start a composition, then press Escape. Expect: composition is cancelled and
   nothing is left behind.
4. Compose while a remote or programmatic change happens (use the demo's
   "insert text" command from the console). Expect: no lost or doubled text.
5. Type `**word**` and `# ` with an input method active. Expect: shortcuts do
   not fire while composing; they fire after commit only if a plain character
   triggers them.
6. Compose in a single-line editor (`mode: "single-line"`, or the `plain` and
   `inline` modes; [editing modes](guides/editing-modes.md)) and press Enter while composing.
   Expect: Enter confirms the composition and does not add a line break; Enter
   after the commit does nothing in a single line.
7. On a phone, type with prediction on, accept a prediction, undo it, and swipe
   a word. Expect: each is one undo step and no text is doubled.
8. Type `@` and a name with an input method active, on
   `/ui/demo/hand-test.html`. **Record** whether the suggestion list opens
   during the composition or after it commits, and whether the choice lands
   correctly.
9. Right-to-left: open `/ui/demo/languages.html` (its first editor uses the
   Arabic test pack, and its third sits on a right-to-left page) and type
   Arabic or Hebrew, then a number, then a Latin word. Expect: the toolbar and
   dialogs are mirrored, and the arrow keys move the caret the way the text
   reads. **Record** where the caret goes at the join of the two directions.

## Phone and tablet

iOS Safari on an iPhone, Android Chrome on a phone, an iPad with a keyboard
attached and an Android tablet if one is at hand. Run steps 0 to 13 on each
phone and steps 14 to 19 once per platform.

To open a page on a phone, run `node tools/conformance/serve.mjs --lan` (after `pnpm build`) on a computer on the same network and open the address it prints with `/ui/demo/` or `/ui/demo/hand-test.html` added. It serves the built files, read-only, to private addresses only, until you stop it. Under WSL2 the address it prints is not reachable from other devices unless WSL uses mirrored networking (or the port is forwarded from Windows and allowed through its firewall). Chrome on Android (version 156 at least) will not open a page on a local network until you allow "Nearby devices" for it (the prompt, or Settings → Apps → Chrome → Permissions); until then it reports `ERR_TOO_MANY_RETRIES` and sends nothing. On an iPhone or iPad, Safari asks once to allow access to the local network (Settings → Privacy & Security → Local Network, then Safari). The address needs its trailing slash (`/ui/demo/`). To find out what a phone's keyboard or browser really sends (when something behaves differently from the browser checks), open `/ui/demo/events.html` instead: it records pointer, key, input, composition and selection events, shows them on the page, and sends them to the terminal where the server runs (`--lan` only; nothing is saved). `/ui/demo/` has four editors: the first has the toolbar, the second has the selection toolbar and the context menu turned on, the third has a 12-character limit, and the fourth is the custom element.

0. Select text by long-press. Expect: the browser's own handles and menu show,
   with no extra toolbar or menu on top of them, even with both turned on.
1. Tap into the editor. Expect: the keyboard opens and the caret is visible
   above it (the page scrolls if needed).
2. Long-press a word to select it. Expect: native selection handles work and
   the toolbar reflects the selection.
3. Use the autocorrect suggestion bar to replace a word. Expect: one undo step
   restores the original.
4. Tap a table cell, then a width grip, and drag. Expect: the column resizes
   and the page does not scroll while dragging.
5. Tap an image, drag its resize handle. Expect: it resizes.
6. Rotate the device. Expect: layout reflows; the selection is kept.
7. Paste from another app. Expect: formatting is kept as documented in
   `PASTE.md`; no raw markup shows. (More in "Pasting from real applications".)
8. In the second editor, select a few words, in portrait and in landscape. Expect: native handles show and the selection toolbar does not sit on top of them (step 0), and if it shows, it is inside the screen from side to side.
9. Look at the first editor's toolbar in portrait. Expect: it wraps onto more rows, every control is on the screen, none is cut off, and the page does not scroll sideways.
10. Tap each toolbar button once, with a finger (not a stylus or mouse). Expect: each one works on the first tap, none needs a second tap or a long press, and no tooltip stays over the button.
11. Open the Link and Image dialogs and a menu (text color, table). Expect: each fits the screen in both orientations and the keyboard does not cover its fields (the page scrolls to the focused field).
12. With the keyboard open, rotate the device, then rotate back. Expect: the caret and the selection are where they were, and typing goes on from there.
13. Image upload, on `/ui/demo/hand-test.html`. Open the Image dialog. Expect: it opens on the Upload tab, says "Choose a photo" (not "Drop an image here"), and the tabs and the file control are easy to hit with a finger. Tap the file control. Expect: the system chooser offers the camera and the photo library (on an iPhone: Photo Library, Take Photo or Video, Choose Files). Choose a photo, type a description, tap OK. Expect: the dialog closes, a row with a progress bar shows, and the image appears where the caret was, even if you tapped somewhere else while it was sent. Add `?delay=2000` to the address to have time for that. Turn on airplane mode and try again, or add `?fail=503`. Expect: the row says it failed, with a Try again button that works when the network is back (or without `?fail=503`). Cancel one while it is sent. Expect: the row goes away and no image is inserted.

Steps 14 to 19 are new. **Record** wherever there is no "Expect".

14. Run step 13 again on a large photo from the camera (several megabytes).
    **Record** whether it is sent or refused (the loopback server accepts up
    to 2 MB; a larger body is refused with "too-large"), and that the row says
    why; nothing hangs.
15. With `?alt=1`, run step 13 and leave the description empty. Expect: the
    dialog stays open and says a description is needed; the keyboard does not
    hide the message.
16. The browser's own chrome. In iOS Safari, scroll so the address bar
    collapses and expands while the toolbar is on screen, and tap into the
    editor with the keyboard open. Expect: the toolbar and the dialogs stay
    inside the visible area (not under the address bar, the home indicator or
    the notch), and the caret is not hidden. On Android, do the same with the
    navigation bar in gesture mode and in three-button mode.
17. Android only: press the system Back button with a dialog open, then with
    full screen on. **Record** what happens (the dialog closes, full screen
    ends, or the page goes back). Full screen is a box over the page, not the
    browser's own full screen.
18. iPad (or a tablet) with a keyboard attached: use Cmd or Ctrl with B, I, Z,
    Shift+Z and F, and Tab in a list and in a table. Expect: Escape then Tab
    leaves the writing area. **Record** which shortcuts the browser takes for
    itself instead of the editor.
19. Voice: dictate a sentence with the keyboard's microphone, and with Siri or
    Google voice typing. Expect: the text appears at the caret as one undo
    step.

## Image upload

On `/ui/demo/hand-test.html`, on a computer with a mouse and with the keyboard
alone ([IMAGE-UPLOADS.md](IMAGE-UPLOADS.md), [IMAGES.md](IMAGES.md)). The
automated checks drive this flow in all three engines, but the file drop is
made up in them (and in Chromium only for the Image dialog), so do the drops by
hand in each browser.

1. Drag a picture from the desktop onto the editor text. Expect: it goes in where
   it was dropped, and typing elsewhere meanwhile (with `?delay=2000`) does not
   move it.
2. Drag a picture onto the Image dialog's drop zone and onto the dialog around
   it. Expect: the zone is marked while the file is over it, the note names the
   file, and the browser does not open the picture.
3. Choose a picture with the keyboard (Tab to the file control, Enter). Expect:
   same as a click.
4. Paste a picture copied from an image viewer or a web page. Expect: it is
   sent through the upload function and appears at the caret.
5. Paste a web page's HTML that has an image whose address is a data address.
   Expect: it is sent through the upload function. **Record** where it lands:
   today the whole paste waits for the uploads and lands at the caret as it is
   then ([IMAGE-UPLOADS.md](IMAGE-UPLOADS.md)).
6. Send three pictures at once. Expect: three rows, each with its own bar; they
   can be canceled and retried one by one.
7. Send a picture, then press Mod-Z. Expect: the image goes in one step.
8. Set a width and a caption in the image properties. Expect: the HTML source
   view shows a figure with a caption and the width.

## Pasting from real applications

Each source is copied in the application itself and pasted into
`/ui/demo/hand-test.html` (with the Markdown plugin on), then into a table cell,
a list item and a code block where a step says so. What is expected is in
[CLIPBOARD.md](CLIPBOARD.md) and [PASTE.md](PASTE.md); where the paid line
applies, a result that is "not recovered" is not a failure. After each paste,
press Mod-Z once. Expect: the whole paste goes in one step.

Run each on the computer and, where the application exists there, on the phone
(**Record** the phone result separately: Android strips formatting before the
editor sees a paste, so a source on Android has less to keep):

1. A word processor: a heading, a numbered list with a nested list, bold and
   italic, a link and a table with a merged cell. Expect: real headings and
   nested lists, `colspan` and `rowspan` kept, no `mso-` or class noise in the
   HTML source view.
2. An online document editor: the same. Expect: the same, with no
   `docs-internal-guid` left.
3. A spreadsheet: a range of cells, into a paragraph, into a table cell (it
   fills the cells from there and grows the table), and into a selected cell
   range. Expect: tab-separated plain text fills cells; the HTML keeps
   `colspan`. A fill color, number format or formula is paid and is not
   recovered.
4. A single spreadsheet cell, into a selected cell range. Expect: it fills
   every selected cell.
5. A web page: a section with headings, links, a picture and a footnoted
   passage (a project README on a code host works). Expect: structure kept,
   scripts and styles gone, the picture goes through the image policy, and the
   footnotes become numbered references with a notes list.
6. A mail client: a message with a quoted reply and a signature. Expect: no
   raw markup shows. **Record** how the quoted reply comes through.
7. A code editor with syntax coloring, then a terminal. Expect: the code editor
   pastes as colored HTML and is not read as Markdown; the terminal text,
   including a `#` comment line, stays as typed. Pasted into a code block, both
   go in as plain text, indentation intact.
8. Plain text with blank lines, into a paragraph and into a list item. Expect:
   a paragraph, or an item, for each part.
9. A single web address, with nothing selected, then over selected text, then
   in a code block. Expect: a link; the selected text linked and kept
   formatted; plain text in the code block.
10. A picture copied from an image viewer, from a web page and (on a phone)
    from the photo library. Expect: it goes through the upload function (or
    inline, according to the page) and into a cell and a list item, and
    **nothing** goes into a code block (no message; known, [CLIPBOARD.md](CLIPBOARD.md)).
    In Firefox, and in the oldest Safari, **Record** whether the picture is
    pasted at all: it is not checked there.
    On Android Chrome, paste a photo with a long press and the system's Paste
    (it works, tried 2026-12-16); the keyboard's own clipboard panel refuses
    an image before the page sees it, which is not the editor's to fix.
11. A file copied in a file manager. **Record** what is pasted: usually the
    file's name, because text beats files ([CLIPBOARD.md](CLIPBOARD.md)).
12. A very large selection (a long page, or a 5 MB text file). Expect: it is
    pasted, or refused whole and reported (`content-too-long`), and the page
    stays responsive; nothing is cut short.
13. Paste into a read-only editor and into a single-line field. Expect:
    refused in the first; one line, with the blocks joined by spaces, in the
    second.
14. Drag a selection from the editor into a text field on the page, onto empty
    page, into another editor and into another application. Expect: a move
    into the text field, nothing when dropped on empty page, a copy into the
    other editor. **Record** what the other application receives (not checked
    by the automated runs), and that in Firefox the text is not deleted when
    the drop lands where nothing takes it (fixed, but never confirmed by hand).
15. Hold Ctrl (Alt on a Mac) while dropping a dragged selection inside the
    editor. Expect: it copies instead of moving (not checked by the automated
    runs).
16. Markdown, with the Markdown plugin on (`markdown()` from
    `@rathkit/rte-core/markdown`): copy a few lines from a plain-text editor
    and paste. Expect: headings, lists and links are made. Copy the same text
    from a code editor with syntax coloring. Expect: it pastes as colored HTML,
    not read as Markdown (code editors put HTML on the clipboard, and HTML
    always wins; see `MARKDOWN.md`).
17. A pasted section that has a footnote reference, pasted into the same
    document twice. Expect: a second reference with its own copy of the note.

## Footnotes

In the standard editor (or with `footnotes()` from `@rathkit/rte-core/footnotes` added):

1. Put the caret in a sentence and press Ctrl+Alt+F (Cmd+Option+F on a Mac; some keyboard layouts type a symbol with Option and the key will not reach the editor, so also try the toolbar button). Expect: a small number appears in the text, and the caret is in a new note at the end.
2. Press Ctrl+Alt+Shift+F. Expect: the caret goes back beside the number; press it again and it returns to the note.
3. Tap the number on a phone and move the caret with the arrow keys over it. Expect: it counts as one character; Backspace removes it and its note, and undo brings both back.
4. With a screen reader on, move onto a reference and into the list. Expect: the reference is read as a footnote reference ("Footnote 1") and the list as notes. This has not been tried on a real screen reader.
5. Copy a paragraph that has a reference and paste it somewhere else in the document. Expect: a second reference with its own copy of the note.

## Embeds

Needs a page with the embeds plugin and one provider whose address you can reach (the shipped demos have none; see [EMBEDS.md](EMBEDS.md)). Do each with a screen reader and with the keyboard alone.

1. Insert an embed from the toolbar (address, title). Expect: the dialog names its fields, a refused address says why and stays open, and after inserting the focus is in the paragraph after the card.
2. Move the caret across the card. Expect: the screen reader says "Embedded content from <host>: <title>" once, as a group, and the caret can be placed before and after it.
3. Tab to Load and press Enter. Expect: the frame appears and the Load button is gone; before this, no request went to the provider (check the network panel).
4. Press Escape with the focus on Load. Expect: the focus returns to the editor.
5. Backspace right after an embed. Expect: it goes in one step and Undo brings it back.
6. Paste an approved address into an empty paragraph. Expect: an embed; Undo once gives the link.

## Other surfaces

Each of these was added after the keyboard and contrast audit ([ACCESSIBILITY.md](ACCESSIBILITY.md))
and has not been run with a screen reader or on a phone.

1. Editing modes ([editing modes](guides/editing-modes.md)): on a page with `mode: "single-line"`,
   `inline` and `plain` fields. Expect: a single-line field is announced as a
   single-line text box (not multi-line), Enter does nothing in it and does not
   submit the form, pasted blocks become one line, and a picture or a table
   pasted in is left out.
2. Textarea upgrade ([UPGRADE.md](UPGRADE.md)): a page with a form, a label and
   an upgraded textarea. Expect: clicking the label focuses the writing area,
   the field has the label's name, submitting sends the HTML, and Reset goes
   back to the starting content. On a phone, the same.
3. Plain text export and print ([EXPORT.md](EXPORT.md)): print the page, or
   save it as a PDF. Expect: the writing alone, without the toolbar, find bar
   or status line, over as many pages as it needs.
4. Full screen: on a phone, press the Full screen button, open the keyboard
   and a dialog, then rotate. Expect: the editor fills the window, nothing
   scrolls behind it, the toolbar stays reachable and Escape (or the button)
   leaves it.
5. Toolbar layout: with `overflow` (one row with a More button), on a narrow
   window and on a phone. Expect: every control is reachable from More, with
   the keyboard and with a finger.
6. Themes: `?theme=dark` and `?theme=high-contrast` with the operating system
   in light and in dark mode (and with Windows high contrast on). Expect:
   every surface is readable and the focus ring is visible.

## Spell checking and speech

1. Misspell a word. Expect: the browser underlines it; the context menu offers
   suggestions; choosing one replaces the word as a single undo step.
2. Dictate a sentence (macOS dictation, Windows voice typing, Android voice
   input, iOS dictation). Expect: text appears at the caret and is undoable.

## Zoom and text size

1. Set browser zoom to 200% and 400%. Expect: no horizontal page scroll in the
   toolbar; the toolbar wraps or scrolls and every button stays reachable.
2. Set the browser's minimum font size to large. Expect: the editor text
   follows; handles still line up with their cells.
3. Enable Windows high contrast or forced colors. Expect: the caret,
   selection, toolbar focus ring and table borders are all visible.
4. On a phone, set the system text size to the largest, and then turn on bold
   text (iOS). Expect: the toolbar and the dialogs still fit, and nothing is
   cut off.

## Recording a run

Copy this block to the release notes or the pull request. Put the results of a
screen reader, input method or device pass in
[SUPPORT.md](SUPPORT.md#touch-and-phones) and update the "Not tested on a real
device or program" list in [KNOWN-ISSUES.md](KNOWN-ISSUES.md), and close the
issue it answers only when every step of its section has been run.

```
Date:
Build (version or commit):
Platform and version (OS, device):
Browser and version:
Assistive technology or input method and version:
Keyboard (built-in, hardware, language):
Page used (/ui/demo/, /ui/demo/hand-test.html, other):
Sections run:
Steps failed (section.step, what happened):
Steps recorded (section.step, what was spoken, shown or pasted):
```

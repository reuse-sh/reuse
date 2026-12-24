/**
 * What a search result says about a page, by its address, where the page's own
 * lead is shorter than 110 or longer than 160 characters.
 */
export const searchDescriptions: Record<string, string> = {
  "/lightbox":
    "An image viewer that grows out of the thumbnail and zooms into the detail, with swipe, pinch and keyboard control. Plain browser modules and a React wrapper.",
  "/lightbox/getting-started":
    "Install the lightbox package, import the stylesheet once, then bind the viewer to the element that holds your images, in React or plain JavaScript.",
  "/lightbox/gestures":
    "What each gesture and key does in the lightbox, from a pinch to Escape, compared side by side with iOS Photos, macOS Photos and Google Photos.",
  "/lightbox/examples/product":
    "A product page where the main photo and its detail shots open as one lightbox set, with the code and the reasons behind it for React and HTML.",
  "/lightbox/examples/chat":
    "A chat thread with shared photos, where each message opens a lightbox that pages through its own images only. Code for React and plain HTML.",
  "/lightbox/examples/journal":
    "A photo essay whose images open in one lightbox sequence, each shown whole whatever its crop on the page. Code for React and plain HTML.",
  "/lightbox/examples/annotated":
    "A help article whose screenshots carry notes. On a wide screen the lightbox opens, zooms and pans each photo together with its labels.",
  "/lightbox/examples/album":
    "A conversation shows four tiles of a seven-photo album. One lightbox pages through every photo, and a photo without a tile closes into the +3 tile.",
  "/lightbox/examples/portfolio":
    "A masonry grid of photos with a filter and Load more. The lightbox pages through what the filter shows and keeps its place while more photos load.",
  "/lightbox/examples/contact-sheet":
    "Sixty numbered frames on one sheet. The lightbox keeps their thumbnails in a side column, jumps to a distant frame and plays them as a slideshow.",
  "/lightbox/examples/tall-and-wide":
    "How the lightbox shows a page-long screenshot, a panorama, a transparent PNG and an SVG: tall images scroll, wide ones open whole, both zoom in.",
  "/lightbox/guides/media":
    "Which images the lightbox supports, and how to give it full-size files, previews, dimensions and captions. Examples for React and plain HTML.",
  "/lightbox/api":
    "Every function, option and event of the lightbox: createLightbox and bindLightboxGallery in the browser, useLightbox and useLightboxState in React.",
  "/carousel":
    "A scroll-snap carousel with drag, loop and autoplay, built on your own markup. It scrolls natively on touch and works in React and plain JavaScript.",
  "/carousel/getting-started":
    "Install the carousel package, mark the slides and bind the strip. Your slides stay your own elements, in React or in plain HTML and JavaScript.",
  "/carousel/examples/product-strip":
    "A strip of product cards that moves a page at a time, with arrows that turn off when nothing is left to show. Code for React and plain HTML.",
  "/carousel/examples/coverflow":
    "A looping cover flow whose covers turn and recede the farther they are from the center. Click a side cover to bring it to the middle.",
  "/carousel/examples/stories":
    "Photo stories that advance on their own, with a progress segment for each. Hold to pause, tap one side to go back and the other to go on.",
  "/carousel/examples/product-gallery":
    "A product gallery with a main photo strip and thumbnails that move together. A click opens the lightbox, and the strip stays on the photo it closes on.",
  "/carousel/guides/controls":
    "Arrows, dots and counters for the carousel in several styles. Switch between them, move the strip, and copy the markup for React or plain HTML.",
  "/annotations":
    "Areas, arrows and notes on an image, kept in one JSON format. Draw them in an editor, then show them in the browser, in React or on the server.",
  "/annotations/examples/editor":
    "An image annotation editor: draw a mark, move it, undo it, by mouse or keyboard. The page holds the annotations and gets every change.",
  "/justified-gallery":
    "A justified image gallery: rows of pictures that keep their proportions and fill the width edge to edge, in React and plain JavaScript.",
  "/justified-gallery/getting-started":
    "Install the justified gallery, import the stylesheet once, then lay out the pictures already in your markup, with or without React.",
  "/justified-gallery/examples/captions":
    "A justified gallery where each picture has a title and a line of text under it. Captions of any length leave the picture rows as they are.",
  "/justified-gallery/examples/lightbox":
    "A justified gallery whose pictures open in the lightbox, in gallery order, and close back into their place in the row. React and HTML code.",
  "/masonry":
    "A masonry layout that stacks cards into columns without gaps between rows. It uses the browser's own grid lanes where they exist and a script elsewhere.",
  "/masonry/getting-started":
    "Install the masonry package, import the stylesheet once, then stack the cards already in your markup. Setup for React and plain JavaScript.",
  "/masonry/examples/spans":
    "A masonry grid with as many columns as fit and one featured card that spans two of them, set in plain CSS. Code for React and plain HTML.",
  "/masonry/api":
    "The masonry API: createMasonry for the browser, the Masonry component and useMasonry for React, and the CSS properties for columns and gaps.",
  "/loaders":
    "Thinking dots for AI replies and other waits: a few dots that change shape in the color of your text, and hold still under reduced motion.",
  "/loaders/getting-started":
    "Install the loaders package, then draw the thinking dots on a canvas or drop in the React component. They follow the color of the text around them.",
  "/loaders/examples/chat-reply":
    "Thinking dots that hold a chat reply's place in the thread until its text arrives. The full example with code for React and plain HTML.",
  "/loaders/examples/figures":
    "All sixteen figures the thinking dots can draw, each on repeat. Pass a name to figureConfig to use one of them instead of the full sequence.",
  "/loaders/api":
    "The loaders API: createThinkingDots, its figures and its timeline for the browser, and the ThinkingDots component for React, with every option.",
  "/shadows":
    "Six box-shadow levels and a hairline ring in one stylesheet with no JavaScript. Set the color and strength once, or use them as Tailwind 4 variants.",
  "/shadows/getting-started":
    "Install the shadows package and import one stylesheet. Every shadow is a class, so there is no JavaScript to run. A Tailwind 4 entry is included.",
  "/shadows/examples/cards":
    "Two card patterns, one for code and one for an action, both built from the same scale of six shadows. Code for React and plain HTML.",
  "/shadows/examples/scale":
    "All six shadow levels side by side, with and without the hairline ring that replaces a border, so you can pick one for each surface.",
  "/shadows/api":
    "Every class in the shadows stylesheet, from re-shadow-xs to re-shadow-2xl, the ring and card classes, and the properties that tune them all.",
  "/easing-gradients":
    "CSS gradients that follow an easing curve, so a fade ends without a hard edge, plus a scroll-aware fade for the edges of horizontal scrollers.",
  "/easing-gradients/examples/image-caption":
    "A caption over a photo, made readable by a dark scrim that eases in from nothing instead of starting at a visible line. React and HTML code.",
  "/easing-gradients/examples/fade-edge":
    "A strip that scrolls sideways fades out where there is more to see. Drag it and compare the modes, then copy the code for React or plain HTML.",
  "/easing-gradients/guides/easing-curves":
    "Each easing curve spreads the change differently across the gradient. Compare them and pick by where the fade should be quiet.",
  "/easing-gradients/api":
    "The easing gradients API: CSS classes, easingGradient and easingStops for your own gradients, and createFadeEdge for scrollers, with every option.",
  "/demo-stage":
    "A scripted cursor that plays your real components in a live, looping product demo. It hovers, drags and types, and a visitor can take over by hovering.",
  "/demo-stage/getting-started":
    "Install Demo stage, mark the controls the cursor aims at and write one pass of the scene. It loops while it is on screen, in React or plain HTML.",
  "/demo-stage/api":
    "The Demo stage API: createStage for the browser and the Stage component for React, with the cursor actions a script can use and every option.",
  "/floating-tooltip":
    "One shared tooltip that follows the pointer and slides between triggers, and anchors to the element on keyboard focus. For React and plain JavaScript.",
  "/floating-tooltip/examples/shortcuts":
    "A toolbar whose tooltips name each action and its shortcut, so people learn the keyboard as they use it. Code for React and plain HTML.",
  "/floating-tooltip/examples/people":
    "A tooltip card on a person's name: who they are and what time it is for them, without opening a profile. Code for React and plain HTML.",
  "/cursor-preview":
    "A picture of where a link leads, carried by the pointer and swapped as it moves down the list. It never opens on touch, in React or plain JavaScript.",
  "/cursor-preview/getting-started":
    "Install Cursor preview, import the stylesheet once, then bind it to the list that holds your items. Setup for React and plain JavaScript.",
  "/cursor-preview/examples/timeline":
    "A timeline of years across a line, where each entry's photo hangs off the pointer so the text stays readable. Code for React and plain HTML.",
  "/cursor-preview/examples/menu":
    "A menu whose rows show a preview card with a picture and a line of context, cloned from a template per row. Code for React and plain HTML.",
  "/cursor-preview/api":
    "The Cursor preview API: createCursorPreview for the browser and the CursorPreview component for React, with placement, tilt, delay and styling.",
  "/moving-highlight":
    "One background that slides to the row under the pointer, the focus or the selection, for menus, sidebars and tabs in React or plain JavaScript.",
  "/moving-highlight/getting-started":
    "Install Moving highlight, mark the rows, and bind the highlight to the element that holds them. Setup for React and plain JavaScript.",
  "/moving-highlight/examples/menu":
    "A file menu where one background follows the pointer and the arrow keys from item to item. It works by mouse and by keyboard. React and HTML code.",
  "/moving-highlight/examples/navigation":
    "A sidebar where the highlight rests on the current page and moves away only while you point at or focus another row. React and HTML code.",
  "/moving-highlight/examples/tabs":
    "Tabs with two highlights on one row: the selected fill moves on click, and a lighter one follows the pointer. Code for React and plain HTML.",
  "/moving-highlight/api":
    "The Moving highlight API: createMovingHighlight for the browser and the MovingHighlight component for React, with its modes and selectors.",
  "/hold-to-confirm":
    "A button that acts only after a full press, for deletes and other steps people regret. It works with a pointer, the keyboard and screen readers.",
  "/hold-to-confirm/getting-started":
    "Install Hold to confirm and turn any button into a hold. Your code decides what happens after, in React or plain HTML and JavaScript.",
  "/hold-to-confirm/examples/delete-file":
    "A file card where delete needs a full press. Let go early and the file stays, with no dialog in between. Code for React and plain HTML.",
  "/hold-to-confirm/examples/settings":
    "A destructive action at the end of a settings list, held to confirm instead of asked about in a dialog. Code for React and plain HTML.",
  "/hold-to-confirm/api":
    "The Hold to confirm API: createHoldToConfirm for the browser and HoldToConfirmButton for React, with hold and reset times, states and styling.",
  "/copy-button":
    "A button that copies text, swaps its icon for a check and tells screen readers what happened. It falls back when the clipboard is refused.",
  "/copy-button/getting-started":
    "Install the copy button, import the stylesheet once, then turn any button into one that copies. Setup for React and plain JavaScript.",
  "/copy-button/examples/code-block":
    "A command with a copy button in its corner. The icon turns into a check while the code block stays still. Code for React and plain HTML.",
  "/copy-button/examples/share-link":
    "A share link ready to paste: the button copies the address, shows a check and announces the result. Code for React and plain HTML.",
  "/copy-button/api":
    "The copy button API: createCopyButton for the browser and CopyButton for React, with the text source, the callbacks, its states and styling.",
  "/charts":
    "Clean SVG charts for cards, tables and dashboards: lines, bars, shares, goals, calendars and funnels in one look, read by pointer, touch and arrow keys.",
  "/charts/getting-started":
    "Install the charts package, import the stylesheet once, then describe a chart and give it an element, in React or plain JavaScript.",
  "/charts/guides/choosing":
    "Which chart answers which question: a trend, a share, a goal, a limit or a comparison, with a live sample of each and when to use another.",
  "/charts/guides/themes":
    "Chart colors are CSS variables. Switch between light and dark with one attribute, or give a page or a single card its own palette.",
  "/charts/examples/number-cards":
    "Cards with one number, one sentence and the chart behind it: bars with a goal, a line with a target band and a queue with its forecast.",
  "/charts/examples/detailed-cards":
    "Dashboard cards that carry more than a number: a range with its extremes, a line with its sources and a sentence with its breakdown.",
  "/charts/examples/usage":
    "A usage page with linked trends on top and spending by workload below, by day or as a running total against the included limit.",
  "/charts/examples/dashboard":
    "A sales dashboard with a period, a comparison with the one before, measures to switch and rows that filter every number. React and HTML.",
  "/charts/examples/table":
    "Trends the size of a word for table rows: a line for direction, bars for amounts and cells for how busy each day was. React and HTML.",
  "/charts/examples/trends":
    "Charts of change over time: a line with its peak, dots people can count, strokes for many points, several lines and articles trading places.",
  "/charts/examples/live":
    "A real-time line chart that moves with the clock, eases new values in, reads smoothly under the pointer and breaks when the feed goes silent.",
  "/charts/examples/forecasts":
    "A line with a dotted forecast and its likely range, a line colored above and below its goal, and a running total on its way to a limit.",
  "/charts/examples/stacks":
    "Stacked areas and bars that show a total together with its parts, and money in and out on both sides of zero. Code for React and HTML.",
  "/charts/examples/breakdown":
    "What a total is made of: a flow into named outcomes, one line of shares with a list of values, and a ring around the total itself.",
  "/charts/examples/goals":
    "Goals that fill step by step, a quota by what uses it, a score on a dial, a value between good and bad, and rows beside their past.",
  "/charts/examples/calendar":
    "An activity calendar for a year, a dot calendar for whether something happened, and a status history of ninety days. React and HTML.",
  "/charts/examples/funnel":
    "Two funnels for the same data: a river that reads left to right in a wide card, and stairs that keep long step names in a narrow one.",
  "/charts/examples/spread":
    "Bubbles for two values per item, a swarm that shows every value behind a median, and a profile over six measures. React and HTML code.",
  "/charts/examples/states":
    "What a chart shows before it has data, while new data loads and when a day is missing, without the page moving. Code for React and HTML.",
  "/charts/api":
    "The Charts API: a function for each chart, createChart to draw and update it, the React Chart and card components, and the color variables.",
  "/avatars":
    "Avatars with photos, initials, badges and groups, cut out cleanly on any background. Initials stay when a photo fails. For React and plain JavaScript.",
  "/avatars/getting-started":
    "Install the avatars package, import the stylesheet once, then build avatars or enhance the ones already on the page, with or without React.",
  "/avatars/examples/team":
    "A team list with a status badge on each avatar. The badge is cut into the photo, so no ring fights the background. React and HTML code.",
  "/avatars/examples/stack":
    "A few people in one overlapping avatar stack that ends in a count of the rest, cut out cleanly on any background. React and HTML code.",
};

# Beyond the Software — Website

Static HTML/CSS/JS site deployed via GitHub. Push to `main` to deploy.

---

## Publishing Content

Adding a new piece of content is three steps:

1. Create a Markdown file in the right folder (see below)
2. Run `node build.js`
3. Commit and push — that's it

### Folder structure

```
content/
  articles/        → articles and notes
  videos/          → YouTube videos with notes
  case-studies/    → case studies with fixed four-section outline
```

Each file name becomes the URL slug. `my-article.md` → `my-article.html`.

---

### How to add an article

Create `content/articles/your-slug-here.md`:

```markdown
---
title: "Your Title Here"
date: 2026-12-01
type: article
summary: "One or two sentences shown on the hub card and in search previews."
tags:
  - Change Management
  - Human Behavior & Action
---

Your article content here. Standard Markdown — headings, lists, blockquotes, links all work.
```

**Available tags:** Software · Data Intelligence · AI in Practice · Change Management · Human Behavior & Action

---

### How to add a video

Create `content/videos/your-slug-here.md`:

```markdown
---
title: "Your Video Title"
date: 2026-12-01
type: video
summary: "One or two sentences for the hub card."
tags:
  - Data Intelligence
youtube_id: "dQw4w9WgXcQ"
---

## Notes

Write anything here — notes, takeaways, links mentioned in the video. This appears below the embed.
```

The `youtube_id` is the part after `?v=` in the YouTube URL.
Thumbnail is pulled automatically from YouTube for social previews.

---

### How to add a case study

Create `content/case-studies/your-slug-here.md`:

```markdown
---
title: "Your Case Study Title"
date: 2026-12-01
type: case-study
label: "AI in Practice"
summary: "One or two sentences for the hub card."
tags:
  - Software
  - Change Management
---

## Situation

What was the problem or context going in?

## What We Did

What did you actually do?

## Results

What happened?

## What I Learned

What would you do differently or what does this make you think about?
```

The `label` field is optional (shown as the eyebrow above the title instead of "Case Study").
The four H2 headings are the standard outline — keep them for consistency.

---

### After adding a file

```bash
node build.js
```

That's it. The new HTML page is generated in the root, and `insights.html` is updated automatically.

Do **not** edit `insights.html` between the `<!-- INSIGHTS-LIST:START -->` and `<!-- INSIGHTS-LIST:END -->` comment markers — those lines are overwritten on every build. Everything outside those markers is safe to edit manually.

# Arishi Orra · Lumina site
The original site content is still edited in the same places:
- `content/authors/admin/_index.md`: biography, interests, social links, education and experience
- `content/authors/admin/avatar.jpg`: headshot
- `content/teaching.md`: ETH and IIT Mandi teaching
- `content/publications/index.md`: publication categories and links
- `content/achievements/index.md`: Conferences & Workshops (the filename is retained for existing edits)
- `static/uploads/`: PDF downloads

The Pages workflow checks out the MIT-licensed Lumina theme at a specific commit, applies `lumina-migrate.mjs` to the current data, builds the static site, and runs `lumina-verify.mjs` before deploying. The Elegant theme uses a muted teal accent. Both CV PDFs are copied without modification. No legacy Hugo content was deleted. To restore the previous Hugo deployment, revert the Pages workflow change and rerun it.

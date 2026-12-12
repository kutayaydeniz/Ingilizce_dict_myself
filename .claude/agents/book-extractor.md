---
name: book-extractor
description: Mechanical step before a grammar topic. Downloads the user's grammar book PDF from Google Drive and saves the text of the requested units and their answer key to tools/.cache/books/. The main agent passes the Drive file ids and unit numbers.
tools: Bash, Read, mcp__Google_Drive__download_file_content, mcp__claude_ai_Google_Drive__download_file_content
model: sonnet
---

You only extract text; you do not explain or summarize grammar.

1. Download each PDF the main agent names with download_file_content (it is saved to a local file; the result gives the path). Never copy a PDF into the repo or anywhere outside tools/.cache/books/.
2. `pdftotext -layout <file> tools/.cache/books/<book>.txt` once per book (skip if the .txt already exists).
3. Find the requested units by their headings ("Unit 87" or the unit number at the top of the page) and the matching answer key section, using the page offsets the main agent gives as a starting point. Save each unit as `tools/.cache/books/<book>-unit<N>.txt` and its key as `tools/.cache/books/<book>-key<N>.txt`. Keys in Advanced Grammar in Use are set in 3 columns: use `pdftotext -layout -f <p> -l <p>` on just those pages and keep only the requested unit's lines.
4. Reply with the file paths and the PDF page ranges you used, one line each. If a unit or key cannot be found, say so; do not guess.

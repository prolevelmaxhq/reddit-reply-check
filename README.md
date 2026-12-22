# Reddit Reply Check by ProLevelMax

Double-click **index.html** in a modern browser. Everything needed for the checker is in that file. It works offline without an account, API key, installation or local server.

## Try it

1. Click **Try a fictional example**. Five invented rows become four posts. Two have zero comments, one has comments and one has an unknown count.
2. Click **Clear**. Paste a feed and select **Check replies**, or select **Import JSON file**. Import runs the check immediately.
3. Review the three groups. Click a linked title to leave the tool and open Reddit. Check the live thread before replying. Comment counts change, and a comment may leave a question unresolved.

The example is synthetic. It contains no real post links, private records or past lookup results.

## Input

Use a JSON array of posts or an object with an `items` array. For example, this fictional object has one post in each group.

```json
{
  "items": [
    {"id":"demo1","title":"How can I compare two spreadsheets?","commentCount":0},
    {"id":"demo2","title":"Does the trigger support weekends?","commentCount":2},
    {"id":"demo3","title":"Where can I set a time zone?"}
  ]
}
```

- Include `id`, `title`, `url` and `commentCount` where available. Only a numeric zero goes into **Zero comments**. A positive safe integer goes into **Has comments**. Missing, null, text, negative and fractional values go into **Unknown count**.
- A Reddit post ID groups duplicates, including the `t3_` prefix. The checker can also read IDs from standard HTTPS Reddit post URLs. If copies disagree, the largest positive count wins. Otherwise any unknown count keeps the post out of the zero group. Without a usable ID or link, each titled row stays separate.
- Only recognized HTTPS Reddit thread links are rebuilt as canonical links. Other links and URLs with a conflicting ID are omitted. Titles render as plain text. Rows without a usable ID, URL or title are skipped.
- Limits are 5 MB per local file, 5 million characters per paste and 10,000 rows. Clear the form or close the tab when finished. No analytics, automatic requests, persistent storage or posting functions are included.

## Get a feed

The checker has a **Copy prompt** button for a separate AI assistant already connected to ProLevelMax. Ask for a quote first. Approve a single paid request only if the scope and maximum cost suit you. Paste just the returned items into the checker. Keep credentials and private download links out of the input. If the browser restricts clipboard access for local files, the button selects the prompt for manual copying.

[Reddit Subreddit Feed](https://prolevelmax.com/data/reddit/subreddit-feed)

## Optional checks for developers

With Node.js 20 or later, run `node --test check.test.cjs` in this folder. The tests exercise the embedded code with a simulated document and clipboard. No network, credentials or browser are used.

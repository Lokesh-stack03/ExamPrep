# ExamPath

Static site (`index.html`, `css/`, `js/`, `images/`) hosted on Netlify. One Netlify Function, `netlify/functions/pdfs.mjs`, stores and serves the Current Affairs PDFs using Netlify Blobs.

## Set up on Netlify (once)

1. Connect the Git repository to a Netlify project, or deploy with the Netlify CLI. Browser drag-and-drop is not a documented way to deploy functions.
2. Under **Project configuration > Environment variables**, add `ADMIN_UPLOAD_KEY` with the admin's secret key and mark it as secret. Never put the key in this repository.
3. Deploy again so the function receives the key. Uploads are refused until it is set.

To change the key, change the variable and deploy again.

## Uploading PDFs (admin)

Open `/admin/`, enter the key and choose a PDF named `SSC_...pdf` or `RRB_...pdf` (19 MB maximum). It appears on the site straight away and stays there across deploys. PDFs can be deleted on the same page.

## Run locally

    npm install
    npx netlify-cli dev

Set `ADMIN_UPLOAD_KEY` in a `.env` file, which git ignores. Local uploads are kept separate from the live site.

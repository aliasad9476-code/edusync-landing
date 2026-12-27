# EduSync

A student planner with an interactive example week. The desktop view pairs the offer with a dashboard. On phones, Today comes first. Start 7-day free trial and Book a demo open a choice screen. The proposed price for continuing is PKR 300 per student each month.

## Run the page

Open docs/index.html in Edge or Chrome. Keep the assets folder beside it. The site uses plain HTML, CSS and JavaScript. It needs no package installation or API key.

To create a single offline copy with the fonts, logo and code included, run **python3 scripts/standalone.py**. On Windows you can use **py scripts/standalone.py**. Open dist/index.html. To run the automated checks with Node.js, use **node --test tests/planner.test.cjs tests/flows.test.cjs**.

## Publish the source

1. Put the contents of this project in an empty GitHub repository on the main branch. The docs directory and vercel.json belong at the top level.
2. In the repository settings, open Pages. Choose Deploy from a branch, then main and /docs. Save. Use the URL reported by GitHub after publication.
3. In Vercel, create a project by importing that repository. Leave the root at the repository root and use the Other preset. Leave the build command empty. The included configuration serves docs and sets the response headers. Select Deploy and use the production URL from the project.
4. Open both links in a signed-out window. Check the three upcoming assignments, the mobile Today view, and both routes through Continue. Mark a task complete and then refresh to see the original example week.

If publishing just the standalone file, place it at the root as index.html. Choose the root folder for Pages and the default static site setup on Vercel. Keep it separate from the multi-file configuration, which expects external scripts.

## What the preview does

Students can try homework, edit practice notes, add study blocks, see progress and play a guided tour. Changes last until the page is reloaded. Example sign-ups are simulated. The preview creates no account, meeting, email or payment and sends no form data. Hosting providers may keep their normal access logs.

Only the docs directory needs to be served. Keep database files, assignments, secrets and private contact details outside the site. The sample page asks search engines to skip indexing it. Anyone with a public link can still view it.

Lato Regular and Bold are bundled with their license in docs/assets/OFL.txt.

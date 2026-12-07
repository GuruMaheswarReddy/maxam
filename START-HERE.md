# Run the Maxam store

From this project directory, run `npm run dev`, then open http://127.0.0.1:5173/.

Alternatively, choose **Maxam: run website** in VS Code's Run and Debug panel and press F5. This starts Vite and the Express API together.

Do not open `dist/index.html` using Live Server. The production bundle uses `/assets/` paths and expects `dist` to be the server root. Serving it as `/dist/index.html` from the workspace root requests the assets from the wrong folder. Live Server also does not run the API or support the application's routing.

To test the built application, run `npm run build`, then `npm start` and visit http://127.0.0.1:3001/. Express serves the built files, routes and API together.

The default setup uses local demo storage. Live service credentials and production configuration belong in `.env`; see `.env.example`.

To preview the static production build without the API, run `npm run build` followed by `npm run preview`. Vite serves the output at http://127.0.0.1:4173/.

## Frontend-only Vercel demonstration

The Vercel deployment builds the Vite storefront into `dist` and serves only those static files. Production builds use the local sample catalog and checked-in images, so browsing does not require the Express API, MongoDB, or environment credentials. Account, order, support, delivery-check, newsletter, and payment services are unavailable in this frontend-only demo; no real payments can be processed. `vercel.json` sends direct page URLs and refreshes back to the SPA entry point.

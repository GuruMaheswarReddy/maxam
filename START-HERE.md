# Run the Maxam store

From this project directory, run `npm run dev`, then open http://127.0.0.1:5173/.

Alternatively, choose **Maxam: run website** in VS Code's Run and Debug panel and press F5. This starts Vite and the Express API together.

Do not open `dist/index.html` using Live Server. The production bundle uses `/assets/` paths and expects `dist` to be the server root. Serving it as `/dist/index.html` from the workspace root requests the assets from the wrong folder. Live Server also does not run the API or support the application's routing.

To test the built application, run `npm run build`, then `npm start` and visit http://127.0.0.1:3001/. Express serves the built files, routes and API together.

The default setup uses local demo storage. Live service credentials and production configuration belong in `.env`; see `.env.example`.

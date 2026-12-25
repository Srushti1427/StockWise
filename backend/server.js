import env from './src/config/env.js';
import { connectDatabase } from './src/config/db.js';
import { backfillMissingProductCodes } from './src/services/productCodeService.js';
import { migrateExistingProductCategories } from './src/services/categoryService.js';
import app from './src/app.js';

/**
 * Initializes database connection, runs safe non-destructive migrations, and starts the HTTP server.
 */
async function startServer() {
  try {
    await connectDatabase();
    await backfillMissingProductCodes();
    await migrateExistingProductCategories();

    app.listen(env.port, () => {
      console.log(
        `[SERVER] StockWise API running in ${env.nodeEnv} mode on http://localhost:${env.port}/api`
      );
    });
  } catch (error) {
    console.error('[SERVER] Failed to start:', error.message);
    process.exit(1);
  }
}

startServer();

export default app;

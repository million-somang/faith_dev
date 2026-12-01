import { Hono } from 'hono';
import { ShoppingController } from '../controllers/shopping.controller.js';

export const shoppingRoutes = new Hono();

shoppingRoutes.get('/api/shopping/categories', (c) => ShoppingController.getCategories(c));
shoppingRoutes.get('/api/shopping/viral', (c) => ShoppingController.getViral(c));
shoppingRoutes.get('/api/shopping/goldbox', (c) => ShoppingController.getGoldBox(c));
shoppingRoutes.get('/api/shopping/best', (c) => ShoppingController.getBest(c));
shoppingRoutes.get('/api/shopping/products', (c) => ShoppingController.getProducts(c));
shoppingRoutes.post('/api/shopping/click', (c) => ShoppingController.trackClick(c));
shoppingRoutes.post('/api/shopping/deeplink', (c) => ShoppingController.createDeepLink(c));

export default shoppingRoutes;

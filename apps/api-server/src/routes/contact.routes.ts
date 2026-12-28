import { Hono } from 'hono';
import { ContactController } from '../controllers/contact.controller.js';

export const contactRoutes = new Hono();

contactRoutes.post('/api/contact', (c) => ContactController.submit(c));

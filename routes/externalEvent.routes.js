const express = require('express');
const router = express.Router();
const eventCtrl = require('../controllers/externalEvent.controller');
const { protectOrganizer } = require('../middlewares/auth.middleware');

router.post('/create', protectOrganizer, eventCtrl.createExternalEvent);

module.exports = router;
const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');

router.get('/search', auth, userController.searchUsers);
router.get('/:username', auth, userController.getProfile);
router.get('/:username/posts', auth, userController.getUserPosts);
router.put('/profile', auth, upload.single('profilePicture'), userController.updateProfile);

module.exports = router;

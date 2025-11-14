const { Like, Post, Notification, User } = require('../models');

exports.likePost = async (req, res) => {
  try {
    const { postId } = req.params;

    const post = await Post.findByPk(postId);
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Check if already liked
    const existingLike = await Like.findOne({
      where: {
        postId,
        userId: req.user.id,
      },
    });

    if (existingLike) {
      return res.status(400).json({ error: 'Post already liked' });
    }

    // Create like
    await Like.create({
      postId,
      userId: req.user.id,
    });

    // Update likes count
    await post.increment('likesCount');

    // Create notification if not own post
    if (post.userId !== req.user.id) {
      await Notification.create({
        userId: post.userId,
        triggeredBy: req.user.id,
        type: 'like',
        text: `${req.user.username} liked your post`,
        relatedId: postId,
      });
    }

    res.json({ message: 'Post liked successfully' });
  } catch (error) {
    console.error('Like post error:', error);
    res.status(500).json({ error: 'Failed to like post' });
  }
};

exports.unlikePost = async (req, res) => {
  try {
    const { postId } = req.params;

    const like = await Like.findOne({
      where: {
        postId,
        userId: req.user.id,
      },
    });

    if (!like) {
      return res.status(404).json({ error: 'Like not found' });
    }

    await like.destroy();

    // Update likes count
    const post = await Post.findByPk(postId);
    if (post && post.likesCount > 0) {
      await post.decrement('likesCount');
    }

    res.json({ message: 'Post unliked successfully' });
  } catch (error) {
    console.error('Unlike post error:', error);
    res.status(500).json({ error: 'Failed to unlike post' });
  }
};

exports.getPostLikes = async (req, res) => {
  try {
    const { postId } = req.params;

    const likes = await Like.findAll({
      where: { postId },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'profilePicture', 'fullName'],
        },
      ],
      order: [['createdAt', 'DESC']],
    });

    res.json({ likes });
  } catch (error) {
    console.error('Get post likes error:', error);
    res.status(500).json({ error: 'Failed to get likes' });
  }
};

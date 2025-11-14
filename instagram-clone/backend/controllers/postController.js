const { Post, User, Like, Comment, Follow } = require('../models');
const { Op } = require('sequelize');

exports.createPost = async (req, res) => {
  try {
    const { caption } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: 'Image is required' });
    }

    const post = await Post.create({
      caption: caption || '',
      imageUrl: `/uploads/posts/${req.file.filename}`,
      userId: req.user.id,
    });

    const postWithUser = await Post.findByPk(post.id, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'profilePicture'],
        },
      ],
    });

    res.status(201).json({ post: postWithUser });
  } catch (error) {
    console.error('Create post error:', error);
    res.status(500).json({ error: 'Failed to create post' });
  }
};

exports.getFeed = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    // Get users that current user follows
    const following = await Follow.findAll({
      where: { followerId: req.user.id },
      attributes: ['followingId'],
    });

    const followingIds = following.map(f => f.followingId);
    followingIds.push(req.user.id); // Include own posts

    // Get posts from followed users
    const posts = await Post.findAll({
      where: {
        userId: { [Op.in]: followingIds },
      },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'profilePicture', 'fullName'],
        },
        {
          model: Comment,
          as: 'comments',
          limit: 2,
          order: [['createdAt', 'DESC']],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'username'],
            },
          ],
        },
      ],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset),
    });

    // Check which posts are liked by current user
    const postsWithLikeStatus = await Promise.all(
      posts.map(async (post) => {
        const like = await Like.findOne({
          where: {
            postId: post.id,
            userId: req.user.id,
          },
        });

        return {
          ...post.toJSON(),
          isLiked: !!like,
        };
      })
    );

    res.json({ posts: postsWithLikeStatus });
  } catch (error) {
    console.error('Get feed error:', error);
    res.status(500).json({ error: 'Failed to get feed' });
  }
};

exports.getPost = async (req, res) => {
  try {
    const { id } = req.params;

    const post = await Post.findByPk(id, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'profilePicture', 'fullName'],
        },
        {
          model: Comment,
          as: 'comments',
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'username', 'profilePicture'],
            },
          ],
          order: [['createdAt', 'DESC']],
        },
      ],
    });

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Check if current user liked this post
    const like = await Like.findOne({
      where: {
        postId: post.id,
        userId: req.user.id,
      },
    });

    res.json({
      post: {
        ...post.toJSON(),
        isLiked: !!like,
      },
    });
  } catch (error) {
    console.error('Get post error:', error);
    res.status(500).json({ error: 'Failed to get post' });
  }
};

exports.deletePost = async (req, res) => {
  try {
    const { id } = req.params;

    const post = await Post.findByPk(id);

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    if (post.userId !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await post.destroy();

    res.json({ message: 'Post deleted successfully' });
  } catch (error) {
    console.error('Delete post error:', error);
    res.status(500).json({ error: 'Failed to delete post' });
  }
};

//userController.js
const User = require("../model/User");
const bcrypt = require('bcryptjs');

const createUser = async (req, res) => {
  try {
    const { username, email, password, role } = req.body;

    if (!username?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        status: 'fail',
        message: 'Username, email and password are required'
      });
    }

    if (!['admin', 'cashier'].includes(role)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Role must be admin or cashier'
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({
        status: 'fail',
        message: 'Email already exists'
      });
    }

    const user = await User.create({
      username: username.trim(),
      email: normalizedEmail,
      password,
      role
    });

    return res.status(201).json({
      status: 'success',
      data: {
        user: await User.findById(user._id).select('-password')
      }
    });
  } catch (err) {
    return res.status(500).json({
      status: 'fail',
      message: err.message
    });
  }
};

//find all users
const getAllUsers = async (req, res) => {
  try {
    //get all users from the database
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.status(200).json({
      status: 'success',
      data: { users }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const findUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.status(200).json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


const updateUser = async (req, res) => {
    try {
        const allowedFields = {};
        if (typeof req.body.username === 'string') {
          allowedFields.username = req.body.username.trim();
        }
        if (typeof req.body.email === 'string') {
          allowedFields.email = req.body.email.trim();
        }
        if (['admin', 'cashier'].includes(req.body.role)) {
          allowedFields.role = req.body.role;
        }
        if (typeof req.body.password === 'string' && req.body.password.trim()) {
          allowedFields.password = await bcrypt.hash(req.body.password, 12);
        }

        const user = await User.findByIdAndUpdate(
            req.params.id,
            allowedFields,
            { new: true, runValidators: true }
        ).select('-password');

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.status(200).json({
            message: "User updated successfully",
            data: user
        });

    } catch (err) {
        res.status(500).json({
            message: err.message
        });
    }
};


module.exports = { getAllUsers, findUserById, createUser, updateUser };

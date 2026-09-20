const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const sendEmail = async ({ to, subject, html, text }) => {
  const mailOptions = {
    from: `"Library Management System" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
    text: text || html.replace(/<[^>]*>/g, ''),
  };

  return transporter.sendMail(mailOptions);
};

const sendPasswordResetEmail = async ({ to, name, resetUrl }) => {
  const subject = 'Password Reset Request';
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>Password Reset</h2>
      <p>Hello ${name},</p>
      <p>You requested a password reset for your Library Management System account.</p>
      <p>Click the link below to reset your password. This link expires in 1 hour.</p>
      <p><a href="${resetUrl}" style="display:inline-block;padding:10px 20px;background:#3498db;color:#fff;text-decoration:none;border-radius:4px;">Reset Password</a></p>
      <p>Or copy this URL into your browser:</p>
      <p>${resetUrl}</p>
      <p>If you did not request this, please ignore this email.</p>
    </div>
  `;

  return sendEmail({ to, subject, html });
};

const sendWelcomeEmail = async ({ to, name, password }) => {
  const loginUrl = `${process.env.FRONTEND_URL}/index.html`;
  const subject = 'Welcome to Library Management System';
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>Welcome to the Library!</h2>
      <p>Hello ${name},</p>
      <p>Your member account has been created successfully.</p>
      <p><strong>Login email:</strong> ${to}</p>
      <p><strong>Temporary password:</strong> ${password}</p>
      <p>Please log in and change your password after your first sign-in.</p>
      <p><a href="${loginUrl}" style="display:inline-block;padding:10px 20px;background:#27ae60;color:#fff;text-decoration:none;border-radius:4px;">Login Now</a></p>
      <p>If you did not expect this email, please contact the library administrator.</p>
    </div>
  `;

  return sendEmail({ to, subject, html });
};

const sendPasswordResetNotification = async ({ to, name, password }) => {
  const subject = 'Your Password Has Been Reset';
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>Password Reset</h2>
      <p>Hello ${name},</p>
      <p>Your library account password has been reset by an administrator.</p>
      <p><strong>New temporary password:</strong> ${password}</p>
      <p>Please log in and change your password as soon as possible.</p>
    </div>
  `;

  return sendEmail({ to, subject, html });
};

module.exports = { sendEmail, sendPasswordResetEmail, sendWelcomeEmail, sendPasswordResetNotification };

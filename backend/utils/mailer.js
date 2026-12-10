
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: Number(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export async function sendNewUserNotification(user) {
  const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER;

  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS || !adminEmail) {
    console.warn("Email not configured. Skipping admin notification.");
    return;
  }

  const name = escapeHtml(user.name || "New User");
  const email = escapeHtml(user.email || "Not provided");

  const date = new Date(
    user.createdAt || Date.now()
  ).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const adminUrl = `${
    process.env.FRONTEND_URL || "http://localhost:3000"
  }/admin`;

  const safeAdminUrl = escapeHtml(adminUrl);

  const text = `
SPS AI Assistant
NEW USER REGISTRATION

Hello Admin,

A new user has successfully registered on SPS AI Assistant.

REGISTRATION DETAILS

Name: ${user.name || "New User"}
Email: ${user.email || "Not provided"}
Registration Date: ${date}
Account Status: Pending Approval

Review Registration:
${adminUrl}

This is an automated notification from SPS AI Assistant.
Please do not reply to this email.

© ${new Date().getFullYear()} SPS AI Assistant. All rights reserved.
  `.trim();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <title>New User Registration</title>
</head>

<body style="margin:0;padding:0;background-color:#f3f5f9;font-family:Arial,Helvetica,sans-serif;color:#172033;">

<table role="presentation" width="100%" cellpadding="0" cellspacing="0"
  style="background-color:#f3f5f9;padding:35px 12px;">
  <tr>
    <td align="center">

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
        style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e9f0;">

        <!-- HEADER -->
        <tr>
          <td style="background:#13296b;padding:30px 32px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:25px;font-weight:700;letter-spacing:-0.5px;">
              SPS AI Assistant
            </h1>
            <p style="margin:9px 0 0;color:#cbd7f5;font-size:11px;letter-spacing:2px;">
              ADMINISTRATION &amp; USER MANAGEMENT
            </p>
          </td>
        </tr>

        <!-- CONTENT -->
        <tr>
          <td style="padding:35px 32px 20px;">

            <p style="margin:0 0 10px;color:#64748b;font-size:12px;font-weight:700;letter-spacing:1.2px;">
              ACCOUNT NOTIFICATION
            </p>

            <h2 style="margin:0 0 15px;color:#13296b;font-size:25px;line-height:1.3;">
              New User Registration
            </h2>

            <p style="margin:0 0 25px;color:#475569;font-size:14px;line-height:1.8;">
              Hello Admin,
              <br><br>
              A new user has successfully registered on
              <strong style="color:#13296b;">SPS AI Assistant</strong>.
              Please review the registration details below.
            </p>

            <!-- STATUS -->
            <table role="presentation" cellpadding="0" cellspacing="0"
              style="margin-bottom:22px;">
              <tr>
                <td style="background:#fff7e6;border:1px solid #f6d99a;border-radius:20px;padding:8px 14px;">
                  <span style="color:#9a6500;font-size:12px;font-weight:700;">
                    ● &nbsp;Pending Approval
                  </span>
                </td>
              </tr>
            </table>

            <!-- DETAILS CARD -->
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
              style="border:1px solid #e5eaf2;border-radius:9px;">

              <tr>
                <td colspan="2" style="padding:17px 20px;background:#f8faff;border-bottom:1px solid #e5eaf2;">
                  <h3 style="margin:0;color:#13296b;font-size:15px;">
                    Registration Details
                  </h3>
                </td>
              </tr>

              <tr>
                <td width="38%" style="padding:16px 20px;color:#64748b;font-size:13px;border-bottom:1px solid #edf0f5;">
                  Full Name
                </td>
                <td style="padding:16px 20px;color:#172033;font-size:13px;font-weight:700;border-bottom:1px solid #edf0f5;">
                  ${name}
                </td>
              </tr>

              <tr>
                <td style="padding:16px 20px;color:#64748b;font-size:13px;border-bottom:1px solid #edf0f5;">
                  Email Address
                </td>
                <td style="padding:16px 20px;color:#172033;font-size:13px;border-bottom:1px solid #edf0f5;word-break:break-word;">
                  ${email}
                </td>
              </tr>

              <tr>
                <td style="padding:16px 20px;color:#64748b;font-size:13px;border-bottom:1px solid #edf0f5;">
                  Registered On
                </td>
                <td style="padding:16px 20px;color:#172033;font-size:13px;border-bottom:1px solid #edf0f5;">
                  ${escapeHtml(date)}
                </td>
              </tr>

              <tr>
                <td style="padding:16px 20px;color:#64748b;font-size:13px;">
                  Account Status
                </td>
                <td style="padding:16px 20px;color:#b7791f;font-size:13px;font-weight:700;">
                  Pending Approval
                </td>
              </tr>

            </table>

            <!-- CTA -->
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
              style="margin-top:30px;">
              <tr>
                <td align="center">
                  <a href="${safeAdminUrl}"
                    style="display:inline-block;background:#13296b;color:#ffffff;text-decoration:none;padding:15px 28px;border-radius:7px;font-size:14px;font-weight:700;">
                    Review Registration &nbsp; →
                  </a>
                </td>
              </tr>
            </table>

            <p style="margin:25px 0 10px;color:#64748b;font-size:13px;line-height:1.7;">
              Please review this registration in the administration panel
              and take the appropriate approval action.
            </p>

          </td>
        </tr>

        <!-- FOOTER -->
        <tr>
          <td style="padding:24px 32px;background:#f8faff;border-top:1px solid #e8edf5;text-align:center;">

            <p style="margin:0 0 8px;color:#13296b;font-size:14px;font-weight:700;">
              SPS AI Assistant
            </p>

            <p style="margin:0 0 12px;color:#64748b;font-size:11px;line-height:1.7;">
              This is an automated system notification.
              Please do not reply to this email.
            </p>

            <p style="margin:0;color:#94a3b8;font-size:11px;">
              © ${new Date().getFullYear()} SPS AI Assistant. All rights reserved.
            </p>

          </td>
        </tr>

      </table>

    </td>
  </tr>
</table>

</body>
</html>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"SPS AI Assistant" <${process.env.EMAIL_USER}>`,
      to: adminEmail,
      subject: "New User Registration | SPS AI Assistant",
      text,
      html,
    });

    return info;
  } catch (error) {
    console.error("EMAIL SENDING FAILED:", error);
    throw error;
  }
}

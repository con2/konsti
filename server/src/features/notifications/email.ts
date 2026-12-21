import {
  Transporter,
  createTestAccount,
  createTransport,
  getTestMessageUrl,
} from "nodemailer";
import { serverConfig } from "server/config/serverConfig";
import { getServerEnv } from "server/config/serverEnv";
import { EmailMessage } from "server/features/notifications/senderCommon";

export class EmailSender {
  private transport: Transporter | undefined;
  // Used for testing
  private sentMessages: EmailMessage[] = [];

  async getTransport(): Promise<Transporter> {
    if (this.transport) {
      return this.transport;
    }
    const { NODE_ENV, SETTINGS } = getServerEnv();
    if (NODE_ENV === "test") {
      // Tests only assert on the messages handed to the transport, so keep them off
      // the network: the shared test-account service goes down and fails the suite
      this.transport = createTransport({ jsonTransport: true });
    } else if (SETTINGS === "production") {
      this.transport = createTransport({
        host: serverConfig.get().emailSMTPHost,
        port: serverConfig.get().emailSMTPPort,
      });
    } else {
      const account = await createTestAccount();
      this.transport = createTransport({
        host: serverConfig.get().emailSMTPHost,
        port: serverConfig.get().emailSMTPPort,
        auth: {
          user: account.user,
          pass: account.pass,
        },
      });
    }
    return this.transport;
  }

  getSentEmails(): EmailMessage[] {
    return this.sentMessages;
  }

  async sendEmail(message: EmailMessage): Promise<void> {
    const transporter = await this.getTransport();
    const info = await transporter.sendMail(message);
    if (getServerEnv().SETTINGS === "production") {
      return;
    }

    this.sentMessages.push(message);
    // eslint-disable-next-line no-console
    console.log(getTestMessageUrl(info));
  }
}

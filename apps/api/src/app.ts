import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { ZodError } from "zod";
import { HttpError } from "./common/errors/http-error";
import { env } from "./config/env";
import { createAuthRouter } from "./modules/auth/auth.router";
import { customersRouter } from "./modules/customers/customers.router";
import { dashboardRouter } from "./modules/dashboard/dashboard.router";
import { createEstimatesRouter } from "./modules/estimates/estimates.router";
import { jobsRouter } from "./modules/jobs/jobs.router";
import { mediaRouter } from "./modules/media/media.router";
import { messagesRouter } from "./modules/messages/messages.router";
import { tasksRouter } from "./modules/tasks/tasks.router";
import { uploadsRouter } from "./modules/uploads/uploads.router";
import { usersRouter } from "./modules/users/users.router";
import { vehiclesRouter } from "./modules/vehicles/vehicles.router";
import { webhooksRouter } from "./modules/webhooks/webhooks.router";

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: env.FRONTEND_ORIGIN,
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json());

  app.get("/", (_request, response) => {
    response.json({
      message: "Royal AI Assistant API",
      docs: {
        dashboard: "/api/dashboard/manager",
        jobs: "/api/jobs",
        estimates: "/api/estimates",
        auth: {
          login: "/auth/login",
          me: "/auth/me",
          logout: "/auth/logout",
        },
        customers: "/api/customers",
        vehicles: "/api/vehicles",
        media: "/api/media",
        messages: "/api/messages",
        tasks: "/api/tasks",
        users: "/users",
        uploads: "/api/uploads",
        webhooks: "/api/webhooks",
      },
    });
  });

  app.use("/auth", createAuthRouter());
  app.use("/api/customers", customersRouter);
  app.use("/api/vehicles", vehiclesRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/jobs", jobsRouter);
  app.use("/api/estimates", createEstimatesRouter());
  app.use("/api/media", mediaRouter);
  app.use("/api/messages", messagesRouter);
  app.use("/api/tasks", tasksRouter);
  app.use("/users", usersRouter);
  app.use("/api/uploads", uploadsRouter);
  app.use("/api/webhooks", webhooksRouter);

  app.use(
    (
      error: unknown,
      _request: express.Request,
      response: express.Response,
      _next: express.NextFunction
    ) => {
      if (error instanceof HttpError) {
        response.status(error.statusCode).json({
          message: error.message,
        });
        return;
      }

      if (error instanceof ZodError) {
        response.status(400).json({
          message: "Invalid request payload.",
          issues: error.flatten(),
        });
        return;
      }

      if (error instanceof Error) {
        console.error(error);

        response.status(500).json({
          message: "Internal server error.",
        });
        return;
      }

      response.status(500).json({
        message: "Unknown server error.",
      });
    }
  );

  return app;
}

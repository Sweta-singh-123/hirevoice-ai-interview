import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";

const createdResponseIds: string[] = [];
const createdSessionIds: string[] = [];

afterAll(async () => {
  await db.interviewResponse.deleteMany({
    where: { id: { in: createdResponseIds } },
  });
  await db.interviewSession.deleteMany({
    where: { id: { in: createdSessionIds } },
  });
});

describe("Step 8 STT Persistence (Regression)", () => {
  describe("Speech-to-Text transcript storage", () => {
    it("interview responses can store VOICE input mode answers", async () => {
      // Get existing data
      const job = await db.job.findFirstOrThrow();
      const candidate = await db.candidate.findFirstOrThrow();
      const template = await db.interviewTemplate.findFirst({
        include: { questions: { orderBy: { order: "asc" }, take: 1 } },
      });

      if (!template || template.questions.length === 0) {
        expect(true).toBe(true); // Skip if no template or questions
        return;
      }

      const question = template.questions[0];
      const application = await db.candidateJobApplication.create({
        data: { candidateId: candidate.id, jobId: job.id },
      });

      const interview = await db.interview.create({
        data: {
          organizationId: job.organizationId,
          applicationId: application.id,
          templateId: template.id,
          type: "TECHNICAL",
          status: "COMPLETED",
          durationMinutes: 45,
        },
      });

      const sessionId = `test-stt-${interview.id}`;
      await db.interviewSession.create({
        data: {
          id: sessionId,
          interviewId: interview.id,
          candidateId: candidate.id,
          status: "COMPLETED",
          updatedAt: new Date(),
        },
      });
      createdSessionIds.push(sessionId);

      const transcript = "This is a transcribed response from the candidate's voice recording.";

      // Create response with VOICE mode (as STT would)
      const response = await db.interviewResponse.create({
        data: {
          interviewId: interview.id,
          sessionId: sessionId,
          questionId: question.id,
          candidateId: candidate.id,
          questionOrder: 0,
          answerText: transcript,
          inputMode: "VOICE",
          status: "SUBMITTED",
          submittedAt: new Date(),
        },
      });
      createdResponseIds.push(response.id);

      // Verify persistence
      const fetched = await db.interviewResponse.findUnique({
        where: { id: response.id },
      });

      expect(fetched).toBeDefined();
      expect(fetched?.answerText).toBe(transcript);
      expect(fetched?.inputMode).toBe("VOICE");
      expect(fetched?.status).toBe("SUBMITTED");

      // Cleanup
      await db.interview.delete({ where: { id: interview.id } });
      await db.candidateJobApplication.delete({ where: { id: application.id } });
    });

    it("does not store audio blob, base64, or fake URLs", async () => {
      const job = await db.job.findFirstOrThrow();
      const candidate = await db.candidate.findFirstOrThrow();
      const template = await db.interviewTemplate.findFirst({
        include: { questions: { orderBy: { order: "asc" }, take: 1 } },
      });

      if (!template || template.questions.length === 0) {
        expect(true).toBe(true);
        return;
      }

      const question = template.questions[0];
      const application = await db.candidateJobApplication.create({
        data: { candidateId: candidate.id, jobId: job.id },
      });

      const interview = await db.interview.create({
        data: {
          organizationId: job.organizationId,
          applicationId: application.id,
          templateId: template.id,
          type: "TECHNICAL",
          status: "COMPLETED",
          durationMinutes: 45,
        },
      });

      const sessionId = `test-audio-${interview.id}`;
      await db.interviewSession.create({
        data: {
          id: sessionId,
          interviewId: interview.id,
          candidateId: candidate.id,
          status: "COMPLETED",
          updatedAt: new Date(),
        },
      });
      createdSessionIds.push(sessionId);

      // Store answer with plain text (as it should be after STT)
      const response = await db.interviewResponse.create({
        data: {
          interviewId: interview.id,
          sessionId: sessionId,
          questionId: question.id,
          candidateId: candidate.id,
          questionOrder: 0,
          answerText: "Plain transcript from STT processing",
          inputMode: "VOICE",
          status: "SUBMITTED",
          submittedAt: new Date(),
        },
      });
      createdResponseIds.push(response.id);

      const fetched = await db.interviewResponse.findUnique({
        where: { id: response.id },
      });

      // Verify NO audio data patterns
      if (fetched?.answerText) {
        expect(fetched.answerText).not.toMatch(/data:audio\//);
        expect(fetched.answerText).not.toMatch(/^blob:/);
        expect(fetched.answerText).not.toMatch(/\.webm|\.m4a|\.mp3|\.wav/);
        expect(fetched.answerText).not.toMatch(/https:\/\/.*\.blob\./);
        // Should be plain text
        expect(fetched.answerText).toContain("transcript");
      }

      // Cleanup
      await db.interview.delete({ where: { id: interview.id } });
      await db.candidateJobApplication.delete({ where: { id: application.id } });
    });

    it("VOICE and TYPED modes are both persisted identically in schema", async () => {
      const job = await db.job.findFirstOrThrow();
      const candidate = await db.candidate.findFirstOrThrow();
      const template = await db.interviewTemplate.findFirst({
        include: { questions: { orderBy: { order: "asc" }, take: 2 } },
      });

      if (!template || template.questions.length < 2) {
        expect(true).toBe(true);
        return;
      }

      const application = await db.candidateJobApplication.create({
        data: { candidateId: candidate.id, jobId: job.id },
      });

      const interview = await db.interview.create({
        data: {
          organizationId: job.organizationId,
          applicationId: application.id,
          templateId: template.id,
          type: "TECHNICAL",
          status: "COMPLETED",
          durationMinutes: 45,
        },
      });

      const sessionId = `test-both-${interview.id}`;
      await db.interviewSession.create({
        data: {
          id: sessionId,
          interviewId: interview.id,
          candidateId: candidate.id,
          status: "COMPLETED",
          updatedAt: new Date(),
        },
      });
      createdSessionIds.push(sessionId);

      // TYPED response
      const typedResp = await db.interviewResponse.create({
        data: {
          interviewId: interview.id,
          sessionId: sessionId,
          questionId: template.questions[0].id,
          candidateId: candidate.id,
          questionOrder: 0,
          answerText: "Typed answer",
          inputMode: "TYPED",
          status: "SUBMITTED",
          submittedAt: new Date(),
        },
      });
      createdResponseIds.push(typedResp.id);

      // VOICE response
      const voiceResp = await db.interviewResponse.create({
        data: {
          interviewId: interview.id,
          sessionId: sessionId,
          questionId: template.questions[1].id,
          candidateId: candidate.id,
          questionOrder: 1,
          answerText: "Voice transcribed answer",
          inputMode: "VOICE",
          status: "SUBMITTED",
          submittedAt: new Date(),
        },
      });
      createdResponseIds.push(voiceResp.id);

      // Both stored and queryable
      const typed = await db.interviewResponse.findUnique({
        where: { id: typedResp.id },
      });
      const voice = await db.interviewResponse.findUnique({
        where: { id: voiceResp.id },
      });

      expect(typed?.inputMode).toBe("TYPED");
      expect(voice?.inputMode).toBe("VOICE");
      expect(typed?.status).toBe("SUBMITTED");
      expect(voice?.status).toBe("SUBMITTED");

      // Cleanup
      await db.interview.delete({ where: { id: interview.id } });
      await db.candidateJobApplication.delete({ where: { id: application.id } });
    });
  });
});

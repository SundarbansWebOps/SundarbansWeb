import { test, expect } from '@playwright/test';
import { mockSupabase } from './supabase-mock.js';

async function routeTutorApi(page) {
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname.replace(/^\/api\/v1/, '');
    const method = route.request().method();

    if (method === 'GET' && p === '/knowledge/courses') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              courseCode: 'BSCCS2003',
              courseName: 'Programming Modern Applications',
              _count: { _all: 3 },
            },
            { courseCode: 'BSCS1002', courseName: 'Python', _count: { _all: 3 } },
          ],
        }),
      });
    }
    if (method === 'GET' && p.startsWith('/knowledge/courses/') && p.endsWith('/weeks')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 'doc-1',
              title: 'Week 2 Normalization Notes',
              weekNumber: 2,
              pageCount: 8,
              chunkCount: 6,
            },
          ],
        }),
      });
    }
    if (method === 'GET' && p === '/documents') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 'doc-1',
              title: 'Week 2 Normalization Notes',
              courseCode: 'BSCCS2003',
              weekNumber: 2,
              documentType: 'NOTES',
              pageCount: 8,
            },
          ],
        }),
      });
    }
    if (method === 'GET' && p === '/documents/doc-1') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: 'doc-1',
            title: 'Week 2 Normalization Notes',
            courseCode: 'BSCCS2003',
            weekNumber: 2,
          },
        }),
      });
    }
    if (method === 'GET' && p === '/documents/doc-1/content') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: 'doc-1',
            title: 'Week 2 Normalization Notes',
            contentJson: { pages: [{ text: 'BCNF requires every determinant to be a superkey.' }] },
          },
        }),
      });
    }
    if (method === 'GET' && p === '/pyq/documents') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 'pyq-1',
              title: 'MAD-1 Quiz 1 - 19 July 2026',
              courseCode: 'BSCCS2003',
              documentType: 'QUIZ',
            },
          ],
        }),
      });
    }
    if (method === 'GET' && p === '/pyq/topics') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [{ topic: 'Normalization', questionCount: 4 }],
        }),
      });
    }
    if (method === 'GET' && p === '/pyq/questions') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            questions: [
              {
                id: 'q-1',
                questionNumber: 1,
                questionText: 'Which normal form eliminates transitive dependencies?',
                questionType: 'MCQ',
                marks: 3,
                topic: 'Normalization',
              },
            ],
            pagination: { page: 1, limit: 20, total: 1 },
          },
        }),
      });
    }
    if (method === 'GET' && p === '/pyq/questions/q-1') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: 'q-1',
            officialAnswer: '3NF',
            answerSource: 'OFFICIAL',
            aiExplanation: '3NF removes transitive functional dependencies.',
          },
        }),
      });
    }
    if (method === 'POST' && p === '/pyq/prepare') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            courseCode: 'BSCCS2003',
            questionCount: 47,
            examYearDistribution: [{ examType: 'End-Term', year: '2026', questionCount: 21 }],
            papers: [{ id: 'pyq-1', title: 'MAD-1 Quiz 1 - 19 July 2026', totalMarks: 39 }],
          },
        }),
      });
    }
    if (method === 'GET' && p.startsWith('/tutor/sessions/')) {
      return route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: { code: 'SESSION_NOT_FOUND', message: 'Not found' },
        }),
      });
    }
    if (method === 'POST' && p === '/tutor/chat') {
      const body = JSON.parse(route.request().postData() || '{}');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            sessionId: body.sessionId,
            answer:
              '### Normalization\n\nNormalization splits relations into clean normal forms with minimal redundancy.\n\n```sql\nSELECT * FROM courses;\n```',
            provider: 'gemini',
            visuals: [
              {
                type: 'diagram',
                format: 'mermaid',
                title: 'Normal Form Progression',
                code: 'flowchart TD\nA["1NF Atomic"] --> B{"Partial FD?"}\nB -- No --> C["2NF / 3NF"]',
              },
            ],
            sources: [
              {
                documentTitle: 'BSCCS2003 Notes',
                courseCode: 'BSCCS2003',
                weekNumber: 2,
                pageStart: 2,
                pageEnd: 3,
                similarity: 0.78,
              },
            ],
          },
        }),
      });
    }
    if (method === 'POST' && p === '/pyq/practice') {
      const body = JSON.parse(route.request().postData() || '{}');
      if (body.questionId) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              question: { id: body.questionId, officialAnswer: 'A' },
              correctness: true,
              evaluation: 'VERIFIED',
              explanation: { explanation: 'Matches official key.' },
            },
          }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            questions: [
              {
                id: 'q-1',
                questionText: 'What is a superkey in RDBMS?',
                questionType: 'MCQ',
                marks: 2,
                topic: 'Normalization',
                options: [
                  { label: 'A', text: 'Set of attributes uniquely identifying tuples' },
                  { label: 'B', text: 'Any foreign key' },
                ],
              },
            ],
          },
        }),
      });
    }
    if (method === 'POST' && p === '/pyq/mock/start') {
      const body = JSON.parse(route.request().postData() || '{}');
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: 'mock-1',
            sessionId: body.sessionId,
            courseCode: body.courseCode,
            title: body.title || 'Practice Mock',
            totalMarks: 2,
            durationMinutes: 15,
            status: 'IN_PROGRESS',
            questions: [
              {
                order: 1,
                marksPossible: 2,
                question: {
                  id: 'q-1',
                  questionText: 'Which normal form allows prime RHS dependencies?',
                  questionType: 'MCQ',
                  options: [
                    { label: 'A', text: '3NF' },
                    { label: 'B', text: '1NF' },
                  ],
                },
              },
            ],
          },
        }),
      });
    }
    if (method === 'POST' && p === '/pyq/mock/submit') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            mock: {
              id: 'mock-1',
              courseCode: 'BSCCS2003',
              title: 'Practice Mock',
              score: 2,
              totalMarks: 2,
              status: 'SUBMITTED',
              submittedAt: new Date().toISOString(),
              questions: [
                {
                  id: 'mq-1',
                  selectedAnswer: 'A',
                  question: {
                    questionText: 'Which normal form?',
                    questionType: 'MCQ',
                    officialAnswer: 'A',
                  },
                },
              ],
            },
          },
        }),
      });
    }
    if (method === 'GET' && p.startsWith('/pyq/analytics/')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            sessionId: p.split('/').pop(),
            attempts: 1,
            evaluatedAttempts: 1,
            accuracy: 1,
            topics: [
              { topic: 'Normalization', attempts: 1, evaluated: 1, correct: 1, accuracy: 1 },
            ],
            mockTests: [
              {
                id: 'mock-1',
                courseCode: 'BSCCS2003',
                title: 'Practice Mock',
                score: 2,
                totalMarks: 2,
                durationMinutes: 15,
                status: 'SUBMITTED',
              },
            ],
          },
        }),
      });
    }
    return route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: '{"success":false}',
    });
  });

  return;
}

test.describe('IITM AI Tutor integrated workspace', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('redirects signed-out visitor to login with next=/lounge/tutor', async ({ page }) => {
    await mockSupabase(page, { signedIn: false });
    await page.goto('/#/lounge/tutor');
    await expect(page).toHaveURL(/#\/login\?next=(?:%2F|\/)lounge(?:%2F|\/)tutor/);
  });

  test('renders reference welcome UI, Pinboard, Mermaid diagram Chat, Courses/PYQs, Practice, Mock, and Analytics', async ({
    page,
  }) => {
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await routeTutorApi(page);
    await page.setViewportSize({ width: 1366, height: 900 });
    await mockSupabase(page, { profile: { preferred_name: 'Arpit' } });
    await page.goto('/#/lounge/tutor');

    await expect(page.getByRole('heading', { name: "Let's make learning click." })).toBeVisible();
    await expect(page.getByText(/2 Courses/)).toBeVisible();

    // Open Rough Pad / Pinboard on welcome screen for reference visual match
    await page.getByRole('button', { name: 'Pinboard', exact: true }).click();
    await expect(page.getByText('Rough Pad / Formula Pinboard')).toBeVisible();
    await page.screenshot({ path: 'test-results/tutor-welcome-pinboard.png' });

    // Send chat message & verify Mermaid SVG diagram + Sources + Pin to Rough Pad
    const input = page.getByLabel('Ask Sundarbans AI Tutor');
    await input.fill('Explain normalization in DBMS');
    await page.getByRole('button', { name: 'Ask Tutor' }).click();

    await expect(page.getByRole('heading', { name: 'Normalization', exact: true })).toBeVisible();
    await expect(page.getByText('MERMAID DIAGRAM')).toBeVisible();
    await expect(page.getByText('Normal Form Progression')).toBeVisible();
    await expect(page.getByText('BSCCS2003 Notes')).toBeVisible();
    await page.screenshot({ path: 'test-results/tutor-chat-mermaid.png' });

    // Courses tab + Weeks + Document Content + PYQ Questions + Prep
    await page.getByRole('button', { name: 'Courses', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'My courses', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: /Week 2 Normalization Notes/ }).click();
    await expect(page.getByText('BCNF requires every determinant to be a superkey.')).toBeVisible();
    await page.getByRole('tab', { name: /PYQ Questions/ }).click();
    await expect(
      page.getByText('Which normal form eliminates transitive dependencies?')
    ).toBeVisible();
    await page.getByRole('tab', { name: 'Prep Analysis' }).click();
    await expect(page.getByText('Exam & Year Distribution')).toBeVisible();

    // Practice tab
    await page.getByRole('button', { name: 'Practice', exact: true }).click();
    await page.getByRole('button', { name: 'Start practice' }).click();
    await expect(page.getByText('What is a superkey in RDBMS?')).toBeVisible();
    await page.getByRole('button', { name: /Set of attributes/ }).click();
    await page.getByRole('button', { name: 'Submit answer' }).click();
    await expect(page.getByText('CORRECT')).toBeVisible();

    // Mock Tests tab
    await page.getByRole('button', { name: 'Mock Tests', exact: true }).click();
    await page.getByRole('button', { name: 'Start mock test' }).click();
    await expect(page.getByText('Q1 of 1')).toBeVisible();
    await page.getByRole('button', { name: 'Submit test' }).click();
    await expect(page.getByText('SUBMITTED', { exact: true })).toBeVisible();

    // Analytics tab
    await page.getByRole('button', { name: 'Analytics', exact: true }).click();
    await expect(page.getByText('100%').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Admin', exact: true })).toHaveCount(0);

    // Mobile drawer check & zero horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Open navigation sidebar' }).click();
    await page.getByRole('button', { name: 'Chat', exact: true }).click();
    await page.waitForTimeout(150);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(1);
    expect(pageErrors).toEqual([]);
  });

  for (const width of [320, 375, 390, 430]) {
    test(`phone ${width}px: Lounge tabs fit, the drawer closes and a wide answer stays on screen`, async ({
      page,
    }) => {
      await routeTutorApi(page);
      await page.route('**/api/v1/tutor/chat', (route) =>
        route.fulfill({
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              answer: `Wide answer

\`\`\`sql
SELECT ${'a_long_column, '.repeat(20)} FROM courses;
\`\`\``,
            },
          }),
        })
      );
      await page.setViewportSize({ width, height: 720 });
      await mockSupabase(page, { profile: { preferred_name: 'Arpit' } });

      await page.goto('/#/lounge');
      const tabs = page.locator('.lnav-tabs a');
      await expect(tabs).toHaveCount(4);
      const boxes = await tabs.evaluateAll((els) =>
        els.map((el) => ({
          fits: el.scrollWidth <= el.clientWidth,
          right: el.getBoundingClientRect().right,
        }))
      );
      for (const box of boxes) {
        expect(box.fits).toBe(true);
        expect(box.right).toBeLessThanOrEqual(width);
      }
      await page.locator('.lnav-tabs').getByRole('link', { name: 'AI Tutor', exact: true }).click();
      await expect(page).toHaveURL(/#\/lounge\/tutor$/);

      const nav = page.getByRole('complementary', { name: 'AI Tutor navigation' });
      await expect(nav).toBeHidden();
      await page.getByRole('button', { name: 'Open navigation sidebar' }).click();
      await expect(nav).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(nav).toBeHidden();

      await page.getByLabel('Ask Sundarbans AI Tutor').fill('Show me a wide query');
      const ask = page.getByRole('button', { name: 'Ask Tutor' });
      const askBox = await ask.boundingBox();
      expect(askBox.x + askBox.width).toBeLessThanOrEqual(width);
      await ask.click();
      await expect(page.getByText('Wide answer')).toBeVisible();
      const overflow = await page
        .locator('.chat-feed')
        .evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
});

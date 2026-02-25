const baseUrl = process.env.BASE_URL || "http://127.0.0.1:3000";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function postJson(path, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(`POST ${path} failed: ${payload.error || response.statusText}`);
  }

  return payload;
}

async function getJson(path, params = {}) {
  const query = new URLSearchParams(params).toString();
  const response = await fetch(`${baseUrl}${path}${query ? `?${query}` : ""}`);
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(`GET ${path} failed: ${payload.error || response.statusText}`);
  }

  return payload;
}

async function run() {
  const created = await postJson("/api/session/create", {
    title: "Smoke Test Session",
    teamCount: 2
  });

  const sessionId = created.session.id;
  const teacherKey = created.session.teacherKey;
  const teamA = created.teams[0];

  assert(sessionId, "Session ID missing");
  assert(teacherKey, "Teacher key missing");
  assert(teamA?.joinCode, "Team A join code missing");

  const student1 = await postJson("/api/team/join", {
    sessionId,
    teamCode: teamA.joinCode,
    nickname: "Alpha"
  });

  const student2 = await postJson("/api/team/join", {
    sessionId,
    teamCode: teamA.joinCode,
    nickname: "Beta"
  });

  let teamState = await getJson("/api/team/state", {
    sessionId,
    teamId: student1.teamId,
    studentId: student1.studentId
  });

  assert(teamState.currentMission?.id === "cap-crunch", "Expected first mission to be cap-crunch");

  const firstMissionOptions = teamState.currentMission.decisions.map((option) => option.id);
  assert(firstMissionOptions.length >= 2, "First mission options missing");

  await postJson("/api/vote", {
    sessionId,
    teamId: student1.teamId,
    studentId: student1.studentId,
    optionId: firstMissionOptions[0]
  });

  await postJson("/api/vote", {
    sessionId,
    teamId: student2.teamId,
    studentId: student2.studentId,
    optionId: firstMissionOptions[1]
  });

  const tieResult = await postJson("/api/mission/resolve", {
    sessionId,
    teamId: student1.teamId
  });

  assert(tieResult.status === "tie-break", "Expected tie-break after split votes");

  await postJson("/api/vote", {
    sessionId,
    teamId: student1.teamId,
    studentId: student1.studentId,
    optionId: firstMissionOptions[0]
  });

  await postJson("/api/vote", {
    sessionId,
    teamId: student2.teamId,
    studentId: student2.studentId,
    optionId: firstMissionOptions[0]
  });

  const resolved1 = await postJson("/api/mission/resolve", {
    sessionId,
    teamId: student1.teamId
  });

  assert(resolved1.status === "resolved", "Expected first mission resolution");

  teamState = await getJson("/api/team/state", {
    sessionId,
    teamId: student1.teamId,
    studentId: student1.studentId
  });

  assert(teamState.currentMission?.id === "contract-choice", "Expected mission 2 to be contract-choice");

  const secondMissionOption = teamState.currentMission.decisions[0].id;

  await postJson("/api/vote", {
    sessionId,
    teamId: student1.teamId,
    studentId: student1.studentId,
    optionId: secondMissionOption
  });

  await postJson("/api/vote", {
    sessionId,
    teamId: student1.teamId,
    studentId: student2.studentId,
    optionId: secondMissionOption
  });

  const resolved2 = await postJson("/api/mission/resolve", {
    sessionId,
    teamId: student1.teamId
  });

  assert(resolved2.status === "resolved", "Expected second mission resolution");
  assert(resolved2.requiresCatalog === true, "Expected concept gate after mission 2");
  assert(resolved2.unlockedConceptId === "cap", "Expected cap concept unlock");

  const capAnswerPayload = {
    sessionId,
    teamId: student1.teamId,
    conceptId: "cap",
    answers: ["cap-q1-b", "cap-q2-c"]
  };

  const capCheckStudent1 = await postJson("/api/catalog/check", {
    ...capAnswerPayload,
    studentId: student1.studentId
  });

  const capCheckStudent2 = await postJson("/api/catalog/check", {
    ...capAnswerPayload,
    studentId: student2.studentId
  });

  assert(capCheckStudent1.passed === true, "Student 1 should pass cap check");
  assert(capCheckStudent2.passed === true, "Student 2 should pass cap check");
  assert(capCheckStudent2.teamGateCleared === true, "Team cap gate should clear after both pass");

  teamState = await getJson("/api/team/state", {
    sessionId,
    teamId: student1.teamId,
    studentId: student1.studentId
  });

  assert(teamState.team.badges.includes("CAP"), "CAP badge should be unlocked");

  const teacherFeed = await getJson("/api/teacher/feed", {
    sessionId,
    teacherKey
  });

  assert(teacherFeed.session.id === sessionId, "Teacher feed session mismatch");
  assert(Array.isArray(teacherFeed.teams) && teacherFeed.teams.length === 2, "Teacher feed teams mismatch");
  assert(Array.isArray(teacherFeed.teams[0].students), "Teacher feed should include per-student rows");

  const deleteResult = await postJson("/api/teacher/delete", {
    sessionId,
    teacherKey
  });

  assert(deleteResult.deleted === true, "Session delete should return deleted=true");

  console.log("Smoke test passed.");
  console.log(`Session ID: ${sessionId}`);
  console.log(`Teacher Key: ${teacherKey}`);
}

run().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});

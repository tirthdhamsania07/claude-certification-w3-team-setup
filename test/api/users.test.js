import test from "node:test";
import assert from "node:assert/strict";
import { ApiError, createUserService } from "../../src/api/users.js";

const seed = () => [
  { id: "1", name: "Asha Rao", email: "asha@example.com" },
  { id: "2", name: "Ben Cole", email: "ben@example.com" },
];

test("listUsers returns seeded users with a count", () => {
  const service = createUserService(seed());
  const response = service.listUsers();

  assert.equal(response.meta.count, 2);
  assert.deepEqual(
    response.data.map((user) => user.id),
    ["1", "2"],
  );
});

test("getUser returns a copy of the requested user", () => {
  const service = createUserService(seed());
  const response = service.getUser(1);

  assert.equal(response.data.name, "Asha Rao");
  response.data.name = "Changed";
  assert.equal(service.getUser("1").data.name, "Asha Rao");
});

test("getUser throws USER_NOT_FOUND with status 404 for an unknown id", () => {
  const service = createUserService(seed());

  assert.throws(
    () => service.getUser("999"),
    (error) =>
      error instanceof ApiError && error.code === "USER_NOT_FOUND" && error.status === 404,
  );
});

test("createUser trims the name and lowercases the email", () => {
  const service = createUserService(seed());
  const response = service.createUser({
    name: "  Chiara Diaz  ",
    email: "  Chiara@Example.COM ",
  });

  assert.deepEqual(response.data, {
    id: "3",
    name: "Chiara Diaz",
    email: "chiara@example.com",
  });
  assert.equal(service.listUsers().meta.count, 3);
});

test("createUser rejects a duplicate email regardless of case and spacing", () => {
  const service = createUserService(seed());

  assert.throws(
    () => service.createUser({ name: "Another Asha", email: " ASHA@Example.com " }),
    (error) =>
      error instanceof ApiError && error.code === "EMAIL_TAKEN" && error.status === 409,
  );
  assert.equal(service.listUsers().meta.count, 2);
});

test("createUser rejects invalid names and emails with VALIDATION_ERROR", () => {
  const service = createUserService(seed());
  const invalidInputs = [
    { name: "   ", email: "valid@example.com" },
    { name: 42, email: "valid@example.com" },
    { name: "Dev", email: "not-an-email" },
    { name: "Dev", email: "" },
    null,
  ];

  for (const input of invalidInputs) {
    assert.throws(
      () => service.createUser(input),
      (error) =>
        error instanceof ApiError && error.code === "VALIDATION_ERROR" && error.status === 400,
    );
  }
  assert.equal(service.listUsers().meta.count, 2);
});

test("the seed array is not mutated by the service", () => {
  const input = seed();
  const service = createUserService(input);

  service.createUser({ name: "Chiara Diaz", email: "chiara@example.com" });

  assert.equal(input.length, 2);
});

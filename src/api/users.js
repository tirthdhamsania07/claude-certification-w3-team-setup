export class ApiError extends Error {
  constructor(code, message, status) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NAME_LENGTH = 80;

export function createUserService(initialUsers = []) {
  const users = initialUsers.map((user) => ({
    id: String(user.id),
    name: String(user.name),
    email: String(user.email).toLowerCase(),
  }));
  let nextId =
    users.reduce((max, user) => {
      const numeric = Number.parseInt(user.id, 10);
      return Number.isNaN(numeric) ? max : Math.max(max, numeric);
    }, 0) + 1;

  function listUsers() {
    return {
      data: users.map((user) => ({ ...user })),
      meta: { count: users.length },
    };
  }

  function getUser(id) {
    const user = users.find((candidate) => candidate.id === String(id));
    if (!user) {
      throw new ApiError("USER_NOT_FOUND", `No user with id "${id}".`, 404);
    }
    return { data: { ...user } };
  }

  function createUser(input) {
    const name = input && typeof input.name === "string" ? input.name.trim() : "";
    const email =
      input && typeof input.email === "string" ? input.email.trim().toLowerCase() : "";

    if (name === "" || name.length > MAX_NAME_LENGTH) {
      throw new ApiError(
        "VALIDATION_ERROR",
        `name must be 1-${MAX_NAME_LENGTH} characters.`,
        400,
      );
    }
    if (!EMAIL_PATTERN.test(email)) {
      throw new ApiError("VALIDATION_ERROR", "email must be a valid email address.", 400);
    }
    if (users.some((user) => user.email === email)) {
      throw new ApiError("EMAIL_TAKEN", `A user with email "${email}" already exists.`, 409);
    }

    const user = { id: String(nextId), name, email };
    nextId += 1;
    users.push(user);
    return { data: { ...user } };
  }

  return { listUsers, getUser, createUser };
}

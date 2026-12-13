describe("Login", () => {
  beforeEach(() => {
    cy.visit("/login");
  });

  it("should show login form", () => {
    cy.get('#email').should("be.visible");
    cy.get('#password').should("be.visible");
    cy.get('button[type="submit"]').should("be.visible");
  });

  it("should login successfully with valid credentials via cookie mock", () => {
    // Use the session-based login (sets cookie via API)
    cy.loginViaCookie();
    cy.visit("/dashboard");
    cy.contains("Dashboard").should("be.visible");
  });
});

export {};
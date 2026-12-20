# MingleCart Project Overview

## 1. Introduction

MingleCart is an AI-powered social-commerce platform that combines social interaction, marketplace discovery, seller storefronts, shopping carts, order management, and conversational assistance. The platform is implemented as a MERN application with React on the frontend and Express, MongoDB, and Socket.IO on the backend.

## 2. Background

Customers increasingly discover products through social content rather than only through traditional catalogue search. MingleCart brings product discovery and purchasing into one environment while allowing customers to follow people, interact with posts, and communicate with sellers.

## 3. Problem Statement

The existing project was initially structured as a social-network application and did not provide a complete social-commerce identity. It also needed stable authentication, consistent marketplace and order workflows, persistent AI assistance, reliable Groq tool calling, and professional documentation. These areas are addressed through the MingleCart implementation and academic package.

## 4. Objectives

- Provide registration, login, logout, profile, follow, post, and messaging workflows.
- Provide active-product discovery, store pages, a 3D showroom, and product inspection.
- Provide cart, cash-on-delivery checkout, stock validation, and order tracking.
- Provide customer, order, and seller AI assistance.
- Add persistent shopping and writing assistant state.
- Produce traceable academic requirements, UML, testing, Agile, and repository documentation.

## 5. Project Scope

The application includes customer and seller features, social interactions, marketplace operations, real-time notifications, AI chat, product recommendations, and order workflows. It uses MongoDB for persistent application data and stores non-secret assistant state in browser local storage.

Guests can browse public products and store pages without signing in. Cart changes, checkout, messaging, and protected assistant actions require an authenticated account.

## 6. Limitations

- Online payment methods are represented in the order model but the active checkout is cash on delivery.
- The 3D showroom uses local product imagery and presentation logic.
- Trello and pull-request evidence must be created by the project team; they are not represented as completed here.
- Live external AI calls depend on valid provider credentials and provider availability.

## 7. Stakeholder Analysis

| Stakeholder | Interest | Responsibility |
|---|---|---|
| Customer | Discovery, communication, reliable purchasing | Enter valid details and use the platform |
| Seller | Store and product management, fulfilment | Maintain accurate inventory and order status |
| Administrator | System stability and monitoring | Review users, orders, logs, and configuration |
| Project student | Delivery and academic documentation | Implement, test, document, and demonstrate |
| Instructor | Evaluation and marking | Verify requirements, design, testing, and report |


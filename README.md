# 🍃 FoodShare AI – Smart Food Redistribution Platform

An intelligent food redistribution platform designed to reduce food waste by connecting food donors such as restaurants, hotels and businesses with nearby NGOs, shelters and food banks.

FoodShare helps redistribute surplus food efficiently through location-based matching and a simple donor and charity management system.

## 🚀 Key Features

- **User Authentication:** Secure registration and login using JWT authentication.
- **Donor Dashboard:** Allows food donors to manage and publish surplus food donations.
- **NGO Dashboard:** Helps charities discover and manage available food donations.
- **Food Redistribution:** Connects donors with nearby NGOs to support efficient food distribution.
- **Donation Management:** Manage food listings and donation information.
- **Responsive Interface:** User-friendly interface for different screen sizes.
- **REST API:** Backend API built using Express.js.

## 🛠️ Technologies Used

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT |
| Development Tools | Git, GitHub, Docker |

## 📂 Project Structure

```text
FoodShare/
├── frontend/       # React frontend application
├── backend/        # Express backend API
├── database/       # Database configuration and seed files
└── docs/           # API documentation
```

## ⚙️ Installation and Setup

### 1. Prerequisites

Install the following:

- Node.js (v18 or later)
- npm
- MongoDB or Docker
- Git

### 2. Clone the Repository

```bash
git clone https://github.com/surendra2522/FOODSHARE.git
```

### 3. Navigate to the Project

```bash
cd FOODSHARE
```

### 4. Start the Database

If using Docker:

```bash
cd database
docker-compose up -d
```

Alternatively, start your local MongoDB service.

### 5. Install Dependencies

Return to the project root if necessary:

```bash
npm run install-all
```

### 6. Configure Environment Variables

Create the required environment files using the variable names expected by the backend.

Configure your MongoDB connection string and JWT secret. Never commit real secrets to GitHub.

### 7. Seed the Database

```bash
npm run seed
```

This creates sample data for local development and testing.

### 8. Run the Application

```bash
npm run dev
```

The application should be available at:

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000
- **API Documentation:** See `docs/API_DOCUMENTATION.md`

## 📸 Application Screenshots

Screenshots of the application will be added here.

<!-- Add actual screenshots after uploading them to the repository -->

## 🎯 Project Objective

The main objective of FoodShare is to reduce edible food waste and support communities in need by making surplus food redistribution easier, faster and more organized.

## 🔮 Future Enhancements

- AI-based food surplus prediction.
- Real-time donation notifications.
- Improved location-based matching.
- Food freshness tracking.
- Advanced analytics and reporting.

## 👨‍💻 Developer

**Surendra Jangili**

B.Tech – Artificial Intelligence and Data Science

- GitHub: https://github.com/surendra2522
- LinkedIn: [Add your LinkedIn profile URL]
- Email: [Add your email address]

---

⭐ If you find this project interesting, consider giving the repository a star!

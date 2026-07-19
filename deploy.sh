#!/bin/bash

# FloraNest Care - Deployment Script
# This script helps deploy your application to various platforms

echo "🌱 FloraNest Care - Deployment Helper"
echo "================================================"

# Function to deploy to Heroku
deploy_heroku() {
    echo "🚀 Deploying to Heroku..."
    
    # Check if Heroku CLI is installed
    if ! command -v heroku &> /dev/null; then
        echo "❌ Heroku CLI not found. Please install it first:"
        echo "   https://devcenter.heroku.com/articles/heroku-cli"
        return 1
    fi
    
    # Login to Heroku
    echo "📝 Please login to Heroku..."
    heroku login
    
    # Create Heroku app
    read -p "Enter your Heroku app name: " app_name
    heroku create $app_name
    
    # Add MongoDB Atlas addon
    heroku addons:create mongolab:sandbox -a $app_name
    
    # Set environment variables
    echo "🔧 Setting environment variables..."
    heroku config:set FLASK_ENV=production -a $app_name
    heroku config:set SECRET_KEY=$(openssl rand -base64 32) -a $app_name
    
    # Set Stripe keys (you'll need to add these manually)
    echo "⚠️  Please set your Stripe keys manually:"
    echo "   heroku config:set STRIPE_PUBLISHABLE_KEY=pk_live_... -a $app_name"
    echo "   heroku config:set STRIPE_SECRET_KEY=sk_live_... -a $app_name"
    echo "   heroku config:set STRIPE_WEBHOOK_SECRET=whsec_... -a $app_name"
    
    # Deploy
    git add .
    git commit -m "Deploy to Heroku"
    git push heroku main
    
    # Open the app
    heroku open -a $app_name
    
    echo "✅ Heroku deployment complete!"
}

# Function to deploy with Docker
deploy_docker() {
    echo "🐳 Deploying with Docker..."
    
    # Check if Docker is installed
    if ! command -v docker &> /dev/null; then
        echo "❌ Docker not found. Please install Docker first:"
        echo "   https://docs.docker.com/get-docker/"
        return 1
    fi
    
    # Build and run with Docker Compose
    echo "🔨 Building Docker containers..."
    docker-compose build
    
    echo "🚀 Starting services..."
    docker-compose up -d
    
    echo "✅ Docker deployment complete!"
    echo "🌐 Your app is running at: http://localhost"
    echo "📊 MongoDB is running at: localhost:27017"
}

# Function to deploy to DigitalOcean
deploy_digitalocean() {
    echo "🌊 Deploying to DigitalOcean..."
    echo "This requires manual setup. Please follow these steps:"
    echo ""
    echo "1. Create a DigitalOcean Droplet (Ubuntu 22.04)"
    echo "2. SSH into your droplet"
    echo "3. Install Docker and Docker Compose"
    echo "4. Clone your repository"
    echo "5. Set up environment variables"
    echo "6. Run: docker-compose up -d"
    echo ""
    echo "📖 Full guide: https://docs.digitalocean.com/tutorials/app-deploy-flask-app/"
}

# Function to deploy to Railway
deploy_railway() {
    echo "🚂 Deploying to Railway..."
    
    # Check if Railway CLI is installed
    if ! command -v railway &> /dev/null; then
        echo "❌ Railway CLI not found. Installing..."
        npm install -g @railway/cli
    fi
    
    # Login to Railway
    railway login
    
    # Initialize project
    railway init
    
    # Deploy
    railway up
    
    echo "✅ Railway deployment complete!"
}

# Function to prepare for deployment
prepare_deployment() {
    echo "📦 Preparing for deployment..."
    
    # Create production requirements if not exists
    if [ ! -f "requirements-production.txt" ]; then
        echo "📝 Creating production requirements..."
        cp requirements.txt requirements-production.txt
        echo "gunicorn==21.2.0" >> requirements-production.txt
        echo "whitenoise==6.6.0" >> requirements-production.txt
    fi
    
    # Create .env.production template if not exists
    if [ ! -f ".env.production" ]; then
        echo "📝 Creating .env.production template..."
        echo "Please fill in your production environment variables in .env.production"
    fi
    
    # Initialize git if not already
    if [ ! -d ".git" ]; then
        echo "📝 Initializing git repository..."
        git init
        git add .
        git commit -m "Initial commit"
    fi
    
    echo "✅ Deployment preparation complete!"
}

# Main menu
echo "Choose deployment option:"
echo "1) Heroku (Free tier available)"
echo "2) Docker (Local/VPS deployment)"
echo "3) DigitalOcean (Manual setup guide)"
echo "4) Railway (Modern platform)"
echo "5) Prepare for deployment"
echo "6) Exit"

read -p "Enter your choice (1-6): " choice

case $choice in
    1)
        prepare_deployment
        deploy_heroku
        ;;
    2)
        prepare_deployment
        deploy_docker
        ;;
    3)
        prepare_deployment
        deploy_digitalocean
        ;;
    4)
        prepare_deployment
        deploy_railway
        ;;
    5)
        prepare_deployment
        ;;
    6)
        echo "👋 Goodbye!"
        exit 0
        ;;
    *)
        echo "❌ Invalid choice. Please run the script again."
        exit 1
        ;;
esac
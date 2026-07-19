// Advanced animations inspired by Framer
class FramerAnimations {
    constructor() {
        this.init();
    }

    init() {
        this.setupIntersectionObserver();
        this.setupParallaxEffects();
        this.setupMouseFollower();
        this.setupSmoothScrolling();
        this.setupPageTransitions();
    }

    // Enhanced Intersection Observer for smoother scroll animations
    setupIntersectionObserver() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('animate-in');
                    
                    // Smoother stagger animation for children
                    const children = entry.target.querySelectorAll('.stagger-child');
                    children.forEach((child, index) => {
                        setTimeout(() => {
                            child.style.opacity = '1';
                            child.style.transform = 'translateY(0)';
                            child.style.transition = 'all 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94)';
                        }, index * 150);
                    });
                }
            });
        }, {
            threshold: 0.05,
            rootMargin: '0px 0px -30px 0px'
        });

        // Observe all animatable elements
        document.querySelectorAll('.animate-on-scroll').forEach(el => {
            observer.observe(el);
        });
    }

    // Parallax effects
    setupParallaxEffects() {
        window.addEventListener('scroll', () => {
            const scrolled = window.pageYOffset;
            const parallaxElements = document.querySelectorAll('.parallax');
            
            parallaxElements.forEach(element => {
                const speed = element.dataset.speed || 0.5;
                const yPos = -(scrolled * speed);
                element.style.transform = `translateY(${yPos}px)`;
            });
        });
    }

    // Enhanced mouse follower effect
    setupMouseFollower() {
        const cursor = document.createElement('div');
        cursor.className = 'cursor-follower';
        document.body.appendChild(cursor);

        let mouseX = 0, mouseY = 0;
        let cursorX = 0, cursorY = 0;

        document.addEventListener('mousemove', (e) => {
            mouseX = e.clientX;
            mouseY = e.clientY;
        });

        const animateCursor = () => {
            // Smoother cursor following
            cursorX += (mouseX - cursorX) * 0.15;
            cursorY += (mouseY - cursorY) * 0.15;
            
            cursor.style.left = cursorX + 'px';
            cursor.style.top = cursorY + 'px';
            
            requestAnimationFrame(animateCursor);
        };
        animateCursor();

        // Enhanced hover effects
        document.querySelectorAll('button, .card, a, input, select, textarea').forEach(el => {
            el.addEventListener('mouseenter', () => {
                cursor.classList.add('cursor-hover');
                cursor.style.transform = 'scale(1.5)';
                cursor.style.background = 'rgba(102, 126, 234, 0.8)';
            });
            el.addEventListener('mouseleave', () => {
                cursor.classList.remove('cursor-hover');
                cursor.style.transform = 'scale(1)';
                cursor.style.background = 'rgba(102, 126, 234, 0.5)';
            });
        });
    }

    // Smooth scrolling
    setupSmoothScrolling() {
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function (e) {
                e.preventDefault();
                const target = document.querySelector(this.getAttribute('href'));
                if (target) {
                    target.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                }
            });
        });
    }

    // Page transitions
    setupPageTransitions() {
        // Add loading animation
        window.addEventListener('beforeunload', () => {
            document.body.classList.add('page-exit');
        });

        // Animate page load
        window.addEventListener('load', () => {
            document.body.classList.add('page-loaded');
        });
    }

    // Magnetic button effect
    static magneticEffect(element) {
        element.addEventListener('mousemove', (e) => {
            const rect = element.getBoundingClientRect();
            const x = e.clientX - rect.left - rect.width / 2;
            const y = e.clientY - rect.top - rect.height / 2;
            
            element.style.transform = `translate(${x * 0.1}px, ${y * 0.1}px)`;
        });

        element.addEventListener('mouseleave', () => {
            element.style.transform = 'translate(0, 0)';
        });
    }

    // Floating animation
    static floatingAnimation(element) {
        let start = null;
        
        function animate(timestamp) {
            if (!start) start = timestamp;
            const progress = timestamp - start;
            
            const y = Math.sin(progress * 0.002) * 10;
            element.style.transform = `translateY(${y}px)`;
            
            requestAnimationFrame(animate);
        }
        
        requestAnimationFrame(animate);
    }

    // Ripple effect
    static createRipple(event) {
        const button = event.currentTarget;
        const circle = document.createElement('span');
        const diameter = Math.max(button.clientWidth, button.clientHeight);
        const radius = diameter / 2;

        circle.style.width = circle.style.height = `${diameter}px`;
        circle.style.left = `${event.clientX - button.offsetLeft - radius}px`;
        circle.style.top = `${event.clientY - button.offsetTop - radius}px`;
        circle.classList.add('ripple');

        const ripple = button.getElementsByClassName('ripple')[0];
        if (ripple) {
            ripple.remove();
        }

        button.appendChild(circle);
    }

    // Stagger animation for lists
    static staggerAnimation(container, delay = 100) {
        const items = container.querySelectorAll('.stagger-item');
        items.forEach((item, index) => {
            setTimeout(() => {
                item.classList.add('animate-in');
            }, index * delay);
        });
    }

    // Morphing shapes
    static morphShape(element) {
        const shapes = [
            'border-radius: 50% 20% 80% 30%',
            'border-radius: 30% 70% 20% 80%',
            'border-radius: 80% 30% 50% 20%',
            'border-radius: 20% 80% 30% 70%'
        ];
        
        let currentShape = 0;
        
        setInterval(() => {
            element.style.cssText += shapes[currentShape];
            currentShape = (currentShape + 1) % shapes.length;
        }, 3000);
    }
}

// Initialize animations when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new FramerAnimations();
    
    // Add ripple effect to buttons
    document.querySelectorAll('.btn').forEach(button => {
        button.addEventListener('click', FramerAnimations.createRipple);
        FramerAnimations.magneticEffect(button);
    });
    
    // Add floating animation to cards
    document.querySelectorAll('.card').forEach(card => {
        if (Math.random() > 0.5) {
            FramerAnimations.floatingAnimation(card);
        }
    });
});

// Smooth page transitions
function smoothTransition(url) {
    document.body.classList.add('page-transition-out');
    setTimeout(() => {
        window.location.href = url;
    }, 300);
}

// Loading states
function showLoading(button) {
    const originalText = button.textContent;
    button.innerHTML = '<span class="loading"></span> Loading...';
    button.disabled = true;
    
    return () => {
        button.textContent = originalText;
        button.disabled = false;
    };
}

// Export for use in other files
window.FramerAnimations = FramerAnimations;
window.smoothTransition = smoothTransition;
window.showLoading = showLoading;
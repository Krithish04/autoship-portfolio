resource "aws_security_group" "server" {
  name        = "${var.project_name}-sg"
  description = "Allow public HTTP/HTTPS and restrict SSH and Grafana to owner IP"

  # Public web traffic
  ingress {
    description = "HTTP"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  # Restricted admin & monitoring access
  ingress {
    description = "SSH from owner IP only"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.owner_cidr]
  }

  ingress {
    description = "Grafana from owner IP only"
    from_port   = 3001
    to_port     = 3001
    protocol    = "tcp"
    cidr_blocks = [var.owner_cidr]
  }

  egress {
    description = "Allow outbound traffic for package updates, GHCR pulls, and alerts"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${var.project_name}-sg"
  }
}
